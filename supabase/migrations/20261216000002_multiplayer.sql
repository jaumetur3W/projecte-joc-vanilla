-- Multijugador. S'aplica automàticament en fer push a main (.github/workflows/deploy.yml).
--
-- Com es guarda una partida:
--   games: les lletres del tauler, les opcions, qui juga i quan ha començat.
--   moves: una fila per línia dibuixada. El tauler NO es guarda: es reconstruïx
--          aplicant les jugades en ordre (seq). Cada jugada és un canvi parcial.
--
-- El navegador no escriu mai directament en les taules: tot passa per les
-- funcions d'ací baix, que comproven qui eres i si pots fer-ho.

create table public.games (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references public.profiles (id) on delete cascade,
  guest uuid references public.profiles (id) on delete cascade,
  size text not null check (size in ('small', 'medium', 'large')),
  minutes int not null check (minutes in (0, 1, 3, 5)), -- 0 = fins que s'òmpliga el tauler
  min_length int not null check (min_length between 4 and 7),
  letters jsonb not null check (jsonb_typeof(letters) = 'array'
    and jsonb_array_length(letters) = case size when 'small' then 9 when 'medium' then 25 else 49 end),
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  started_at timestamptz
);

create table public.moves (
  game_id uuid not null references public.games (id) on delete cascade,
  seq int not null,
  player uuid not null references public.profiles (id) on delete cascade,
  from_node int not null,
  to_node int not null,
  word text not null,
  points int not null,
  created_at timestamptz not null,
  primary key (game_id, seq),
  unique (game_id, word)
);

-- Una línia només es pot dibuixar una vegada, en qualsevol dels dos sentits.
create unique index moves_one_per_edge
  on public.moves (game_id, least(from_node, to_node), greatest(from_node, to_node));

-- RLS activat i sense policies: des de fora no es pot llegir ni escriure res.
alter table public.games enable row level security;
alter table public.moves enable row level security;

-- Quant dura una partida. Les de "fins que s'acabe" tenen un límit de 30 minuts.
create function public.game_length(p_minutes int)
returns interval language sql immutable set search_path = '' as $$
  select make_interval(mins => case p_minutes when 0 then 30 else p_minutes end);
$$;

create function public.create_game(p_letters jsonb, p_size text, p_minutes int, p_min_length int)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  delete from public.games where host = auth.uid() and guest is null;
  insert into public.games (host, letters, size, minutes, min_length)
    values (auth.uid(), p_letters, p_size, p_minutes, p_min_length) returning id into v_id;
  return v_id;
end $$;

-- L'amfitrió la crida mentre espera, per a dir que continua ahí.
create function public.ping_game(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.games set seen_at = now() where id = p_id and host = auth.uid() and guest is null;
$$;

create function public.cancel_game(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.games where id = p_id and host = auth.uid() and guest is null;
$$;

-- Si dos s'apunten a la vegada, l'update només li funciona a un.
create function public.join_game(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  update public.games
    set guest = auth.uid(), started_at = now() + interval '3 seconds'
    where id = p_id and guest is null and host <> auth.uid()
      and seen_at > now() - interval '60 seconds';
  if not found then raise exception 'game-not-available'; end if;
end $$;

-- Estat d'una partida: dades + jugades + l'hora del servidor (per al cronòmetre).
create function public.get_game(p_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'letters', g.letters,
    'settings', jsonb_build_object('size', g.size, 'minutes', g.minutes, 'minLength', g.min_length),
    'host', jsonb_build_object('id', h.id, 'username', h.username),
    'guest', case when i.id is not null then jsonb_build_object('id', i.id, 'username', i.username) end,
    'startedAt', floor(extract(epoch from g.started_at) * 1000),
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'moves', coalesce((
      select jsonb_agg(jsonb_build_object(
        'player', m.player, 'from', m.from_node, 'to', m.to_node, 'word', m.word,
        'at', floor(extract(epoch from m.created_at) * 1000)) order by m.seq)
      from public.moves m where m.game_id = g.id), '[]'::jsonb))
  from public.games g
  join public.profiles h on h.id = g.host
  left join public.profiles i on i.id = g.guest
  where g.id = p_id and auth.uid() in (g.host, g.guest);
$$;

create function public.play_move(p_id uuid, p_from int, p_to int, p_word text, p_rarity int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  r int;      -- radi de l'hexàgon
  side int;   -- costat de la matriu on es guarda
  nodes int[];
  v_now timestamptz;
  v_closed int := 0;
  c int;
begin
  -- "for update" bloqueja la partida: si arriben dos jugades a la vegada,
  -- la segona s'espera ací fins que la primera haja acabat.
  select * into g from public.games where id = p_id for update;
  if not found or g.guest is null or auth.uid() is null or auth.uid() not in (g.host, g.guest) then
    raise exception 'not-your-game';
  end if;

  r := case g.size when 'small' then 1 when 'medium' then 2 else 3 end;
  side := 2 * r + 1;
  select array_agg(i) into nodes from generate_series(0, side * side - 1) i
    where i / side + i % side between r and 3 * r;

  v_now := clock_timestamp();
  if v_now < g.started_at then raise exception 'not-started'; end if;
  if v_now >= g.started_at + public.game_length(g.minutes) then raise exception 'match-finished'; end if;

  if not (p_from = any(nodes) and p_to = any(nodes))
     or (p_from / side - p_to / side, p_from % side - p_to % side) not in ((0,1),(0,-1),(1,0),(-1,0),(1,-1),(-1,1)) then
    raise exception 'not-neighbours';
  end if;
  if p_word is null or p_word !~ '^[A-ZÑ]{4,40}$' 
     or length(p_word) < g.min_length then
    raise exception 'too-short';
  end if;
  if left(p_word, 1) <> g.letters ->> p_from then raise exception 'wrong-start'; end if;
  if right(p_word, 1) <> g.letters ->> p_to then raise exception 'wrong-end'; end if;
  if p_rarity is null or p_rarity not between 0 and 3 then raise exception 'bad-rarity'; end if;

  if exists (select 1 from public.moves where game_id = p_id
      and least(from_node, to_node) = least(p_from, p_to)
      and greatest(from_node, to_node) = greatest(p_from, p_to)) then
    raise exception 'edge-taken';
  end if;
  if exists (select 1 from public.moves where game_id = p_id and word = p_word) then
    raise exception 'already-used';
  end if;

  -- Es tanca un triangle per cada node c que ja estiga unit amb p_from i amb p_to.
  foreach c in array nodes loop
    if exists (select 1 from public.moves where game_id = p_id
          and least(from_node, to_node) = least(p_from, c) and greatest(from_node, to_node) = greatest(p_from, c))
       and exists (select 1 from public.moves where game_id = p_id
          and least(from_node, to_node) = least(p_to, c) and greatest(from_node, to_node) = greatest(p_to, c)) then
      v_closed := v_closed + 1;
    end if;
  end loop;

  insert into public.moves values (
    p_id, (select count(*) + 1 from public.moves where game_id = p_id),
    auth.uid(), p_from, p_to, p_word,
    length(p_word) * 10 + p_rarity * 3 + v_closed * 100, v_now);
end $$;

create function public.waiting_games()
returns table (id uuid, host uuid, username text, size text, minutes int, min_length int)
language sql security definer set search_path = '' as $$
  select g.id, g.host, p.username, g.size, g.minutes, g.min_length
  from public.games g join public.profiles p on p.id = g.host
  where g.guest is null and g.seen_at > now() - interval '60 seconds'
  order by g.created_at limit 50;
$$;

-- El ranking es calcula a partir de les partides acabades: no es guarda enlloc.
create function public.ranking()
returns table (username text, wins bigint, played bigint)
language sql security definer set search_path = '' as $$
  with finished as (
    select g.id, g.host, g.guest,
      coalesce(sum(m.points) filter (where m.player = g.host), 0) as host_points,
      coalesce(sum(m.points) filter (where m.player = g.guest), 0) as guest_points
    from public.games g left join public.moves m on m.game_id = g.id
    where g.guest is not null
    group by g.id
    having now() >= g.started_at + public.game_length(g.minutes)
      or count(m.seq) = case g.size when 'small' then 12 when 'medium' then 42 else 90 end
  ), results as (
    select host as player, host_points > guest_points as won from finished
    union all
    select guest, guest_points > host_points from finished
  )
  select p.username, count(*) filter (where r.won), count(*)
  from results r join public.profiles p on p.id = r.player
  group by p.username
  order by 2 desc, 3 asc, 1 limit 20;
$$;

-- Qui pot cridar què: la portada és pública, la resta només amb sessió.
revoke execute on function
  public.create_game(jsonb, text, int, int), public.ping_game(uuid), public.cancel_game(uuid),
  public.join_game(uuid), public.get_game(uuid), public.play_move(uuid, int, int, text, int)
  from public, anon;
grant execute on function
  public.create_game(jsonb, text, int, int), public.ping_game(uuid), public.cancel_game(uuid),
  public.join_game(uuid), public.get_game(uuid), public.play_move(uuid, int, int, text, int)
  to authenticated;
grant execute on function public.waiting_games(), public.ranking() to anon, authenticated;
