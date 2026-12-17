-- Fins a 4 jugadors per partida, amb un codi per a unir-s'hi, i paraules de 3 lletres.
--
-- Abans una partida tenia host + guest. Ara els jugadors van en una taula a part,
-- game_players, amb un lloc (slot) de l'1 al 4. L'amfitrió és el lloc 1.
--
-- Una partida passa per dos estats:
--   en espera:  started_at és null. És una sala: s'hi poden unir jugadors amb el codi
--               (o des de la portada, si no és privada).
--   començada:  started_at és l'hora d'inici (3 segons després d'haver-la llançat).
-- Comença quan l'amfitrió ho demana (amb 2 jugadors o més) o, sola, quan la sala s'ompli.

create table public.game_players (
  game_id uuid not null references public.games (id) on delete cascade,
  player uuid not null references public.profiles (id) on delete cascade,
  slot int not null check (slot between 1 and 4),
  -- Última vegada que va dir que continuava ahí. Qui tanca la pàgina deixa d'eixir en la sala.
  seen_at timestamptz not null default now(),
  primary key (game_id, player),
  unique (game_id, slot)
);
alter table public.game_players enable row level security;

alter table public.games
  add column max_players int not null default 2 check (max_players between 2 and 4),
  add column is_private boolean not null default false,
  add column code text;

-- Un codi només pot estar en una sala en espera a la vegada.
create unique index games_open_code on public.games (code)
  where started_at is null and code is not null;

-- Ara es permeten paraules de 3 lletres.
alter table public.games drop constraint if exists games_min_length_check;
alter table public.games add constraint games_min_length_check check (min_length between 3 and 7);

-- Les partides que ja existien: l'amfitrió i, si n'hi ha, el rival.
insert into public.game_players (game_id, player, slot)
  select id, host, 1 from public.games
  union all
  select id, guest, 2 from public.games where guest is not null;

-- Un jugador només pot estar en una sala en espera a la vegada.
-- No es pot cridar des de fora: només la usen les funcions d'ací baix.
create function public.leave_waiting_rooms(p_player uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.games where host = p_player and started_at is null;
  delete from public.game_players gp using public.games g
    where gp.player = p_player and g.id = gp.game_id and g.started_at is null;
$$;
revoke execute on function public.leave_waiting_rooms(uuid) from public, anon, authenticated;

drop function public.create_game(jsonb, text, int, int);
create function public.create_game(
  p_letters jsonb, p_size text, p_minutes int, p_min_length int,
  p_max_players int default 2, p_private boolean default false
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  -- Sense 0, O, 1 ni I, perquè no es confonguen en dictar el codi.
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  perform public.leave_waiting_rooms(auth.uid());
  -- Les sales que ningú va començar fa temps no servixen per a res.
  delete from public.games where started_at is null and seen_at < now() - interval '1 day';
  -- Si el codi ja el té una altra sala, la unique_violation fa que es torne a provar.
  loop
    begin
      insert into public.games (host, letters, size, minutes, min_length, max_players, is_private, code)
        values (auth.uid(), p_letters, p_size, p_minutes, p_min_length, p_max_players, p_private, (
          select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
          from generate_series(1, 5)))
        returning id into v_id;
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  insert into public.game_players (game_id, player, slot) values (v_id, auth.uid(), 1);
  return v_id;
end $$;

-- Tots els de la sala la criden mentre esperen, per a dir que continuen ahí.
create or replace function public.ping_game(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.game_players set seen_at = now() where game_id = p_id and player = auth.uid();
  update public.games set seen_at = now() where id = p_id and host = auth.uid() and started_at is null;
$$;

-- Fora de la sala qui fa més de 45 segons que no dóna senyals. L'amfitrió mai: ell té el seu propi control.
-- No es pot cridar des de fora.
create function public.drop_absent_players(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.game_players gp using public.games g
    where gp.game_id = p_id and g.id = gp.game_id and g.started_at is null
      and gp.player <> g.host and gp.seen_at < now() - interval '45 seconds';
$$;
revoke execute on function public.drop_absent_players(uuid) from public, anon, authenticated;

create or replace function public.cancel_game(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.games where id = p_id and host = auth.uid() and started_at is null;
$$;

-- Un convidat ix de la sala. L'amfitrió no: ell la cancel·la.
create function public.leave_game(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.games where id = p_id for update;
  delete from public.game_players gp using public.games g
    where gp.game_id = p_id and g.id = gp.game_id and g.started_at is null
      and gp.player = auth.uid() and g.host <> auth.uid();
end $$;

-- "for update" bloqueja la sala: si dos s'apunten a l'últim lloc a la vegada, només n'entra un.
create or replace function public.join_game(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  v_count int;
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  select * into g from public.games where id = p_id for update;
  if not found or g.started_at is not null then raise exception 'game-not-available'; end if;
  -- Ja ets dins (per exemple, l'amfitrió): no cal fer res.
  if exists (select 1 from public.game_players where game_id = p_id and player = auth.uid()) then return; end if;
  if g.seen_at <= now() - interval '60 seconds' then raise exception 'game-not-available'; end if;
  perform public.drop_absent_players(p_id);
  select count(*) into v_count from public.game_players where game_id = p_id;
  if v_count >= g.max_players then raise exception 'game-not-available'; end if;

  perform public.leave_waiting_rooms(auth.uid());
  insert into public.game_players (game_id, player, slot) values (p_id, auth.uid(), (
    select min(s) from generate_series(1, 4) s
    where s not in (select slot from public.game_players where game_id = p_id)));
  -- Amb la sala plena no cal esperar l'amfitrió.
  if v_count + 1 = g.max_players then
    update public.games set started_at = now() + interval '3 seconds' where id = p_id;
  end if;
end $$;

create function public.join_game_by_code(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  select id into v_id from public.games where code = upper(trim(p_code)) and started_at is null;
  if v_id is null then raise exception 'game-not-available'; end if;
  perform public.join_game(v_id);
  return v_id;
end $$;

-- L'amfitrió comença la partida sense esperar que la sala s'òmpliga.
create function public.start_game(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_id and host = auth.uid() for update;
  if not found or g.started_at is not null then raise exception 'game-not-available'; end if;
  perform public.drop_absent_players(p_id);
  if (select count(*) from public.game_players where game_id = p_id) < 2 then
    raise exception 'not-enough-players';
  end if;
  update public.games set started_at = now() + interval '3 seconds' where id = p_id;
end $$;

-- Estat d'una partida: dades + jugadors + jugades + l'hora del servidor (per al cronòmetre).
-- Només la veuen els jugadors que hi són.
create or replace function public.get_game(p_id uuid)
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'letters', g.letters,
    'settings', jsonb_build_object('size', g.size, 'minutes', g.minutes, 'minLength', g.min_length),
    'code', g.code,
    'maxPlayers', g.max_players,
    'host', g.host,
    'players', (
      select jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username) order by gp.slot)
      from public.game_players gp join public.profiles p on p.id = gp.player
      where gp.game_id = g.id
        and (g.started_at is not null or gp.player = g.host or gp.seen_at > now() - interval '45 seconds')),
    'startedAt', floor(extract(epoch from g.started_at) * 1000),
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    -- Fa quant que l'amfitrió no dóna senyals. Els convidats ho usen per a veure que ha marxat.
    'idleMs', floor(extract(epoch from now() - g.seen_at) * 1000),
    'moves', coalesce((
      select jsonb_agg(jsonb_build_object(
        'player', m.player, 'from', m.from_node, 'to', m.to_node, 'word', m.word,
        'points', m.points,
        'at', floor(extract(epoch from m.created_at) * 1000)) order by m.seq)
      from public.moves m where m.game_id = g.id), '[]'::jsonb))
  from public.games g
  where g.id = p_id
    and exists (select 1 from public.game_players where game_id = g.id and player = auth.uid());
$$;

-- Igual que abans, però qui juga és qualsevol dels jugadors de la sala i s'accepten paraules de 3 lletres.
create or replace function public.play_move(
  p_id uuid, p_from int, p_to int, p_word text, p_rarity int, p_extra int default 0
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  g public.games;
  r int;
  side int;
  nodes int[];
  v_now timestamptz;
  v_closed int := 0;
  v_rarity_bonus int;
  c int;
begin
  select * into g from public.games where id = p_id for update;
  if not found or auth.uid() is null
     or not exists (select 1 from public.game_players where game_id = p_id and player = auth.uid()) then
    raise exception 'not-your-game';
  end if;
  if g.started_at is null then raise exception 'not-started'; end if;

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
  if p_word is null or p_word !~ '^[A-ZÑ]{3,40}$'
     or length(p_word) < g.min_length then
    raise exception 'too-short';
  end if;
  if left(p_word, 1) <> g.letters ->> p_from then raise exception 'wrong-start'; end if;
  if right(p_word, 1) <> g.letters ->> p_to then raise exception 'wrong-end'; end if;
  if p_rarity is null or p_rarity not between 0 and 4 then raise exception 'bad-rarity'; end if;
  if p_extra is null or p_extra not between 0 and 120 then raise exception 'bad-extra'; end if;

  if exists (select 1 from public.moves where game_id = p_id
      and least(from_node, to_node) = least(p_from, p_to)
      and greatest(from_node, to_node) = greatest(p_from, p_to)) then
    raise exception 'edge-taken';
  end if;
  if exists (select 1 from public.moves where game_id = p_id and word = p_word) then
    raise exception 'already-used';
  end if;

  foreach c in array nodes loop
    if exists (select 1 from public.moves where game_id = p_id
          and least(from_node, to_node) = least(p_from, c) and greatest(from_node, to_node) = greatest(p_from, c))
       and exists (select 1 from public.moves where game_id = p_id
          and least(from_node, to_node) = least(p_to, c) and greatest(from_node, to_node) = greatest(p_to, c)) then
      v_closed := v_closed + 1;
    end if;
  end loop;

  v_rarity_bonus := case when p_rarity = 4 then 0 else p_rarity * 3 end;

  insert into public.moves values (
    p_id, (select count(*) + 1 from public.moves where game_id = p_id),
    auth.uid(), p_from, p_to, p_word,
    length(p_word) * 10 + v_rarity_bonus + p_extra + v_closed * 100, v_now);
end $$;

-- Les sales en espera que no són privades, per a la portada.
drop function public.waiting_games();
create function public.waiting_games()
returns table (
  id uuid, host uuid, username text, size text, minutes int, min_length int, players int, max_players int
)
language sql security definer set search_path = '' as $$
  select g.id, g.host, p.username, g.size, g.minutes, g.min_length,
    (select count(*)::int from public.game_players gp
      where gp.game_id = g.id and (gp.player = g.host or gp.seen_at > now() - interval '45 seconds')), g.max_players
  from public.games g join public.profiles p on p.id = g.host
  where g.started_at is null and not g.is_private
    and g.seen_at > now() - interval '60 seconds'
  order by g.created_at limit 50;
$$;

-- Guanya qui té més punts que tots els altres. Si dos van empatats dalt de tot, ningú guanya.
create or replace function public.ranking()
returns table (username text, wins bigint, played bigint)
language sql security definer set search_path = '' as $$
  with finished as (
    select g.id
    from public.games g left join public.moves m on m.game_id = g.id
    where g.started_at is not null
    group by g.id
    having now() >= g.started_at + public.game_length(g.minutes)
      or count(m.seq) = case g.size when 'small' then 12 when 'medium' then 42 else 90 end
  ), scores as (
    select f.id, gp.player, coalesce(sum(m.points), 0) as points
    from finished f
      join public.game_players gp on gp.game_id = f.id
      left join public.moves m on m.game_id = f.id and m.player = gp.player
    group by f.id, gp.player
  ), tops as (
    select *, max(points) over (partition by id) as top from scores
  ), results as (
    select player, points = top and count(*) filter (where points = top) over (partition by id) = 1 as won
    from tops
  )
  select p.username, count(*) filter (where r.won), count(*)
  from results r join public.profiles p on p.id = r.player
  group by p.username
  order by 2 desc, 3 asc, 1 limit 20;
$$;

alter table public.games drop column guest;

revoke execute on function
  public.create_game(jsonb, text, int, int, int, boolean), public.leave_game(uuid),
  public.join_game_by_code(text), public.start_game(uuid)
  from public, anon;
grant execute on function
  public.create_game(jsonb, text, int, int, int, boolean), public.leave_game(uuid),
  public.join_game_by_code(text), public.start_game(uuid)
  to authenticated;
grant execute on function public.waiting_games() to anon, authenticated;
