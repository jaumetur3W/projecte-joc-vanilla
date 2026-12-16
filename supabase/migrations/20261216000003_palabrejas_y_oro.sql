-- Suport per a palabrejas raras (raresa 4 amb puntuació aleatòria) i lletra d'or (+extra).

create or replace function public.get_game(p_id uuid)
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
        'points', m.points,
        'at', floor(extract(epoch from m.created_at) * 1000)) order by m.seq)
      from public.moves m where m.game_id = g.id), '[]'::jsonb))
  from public.games g
  join public.profiles h on h.id = g.host
  left join public.profiles i on i.id = g.guest
  where g.id = p_id and auth.uid() in (g.host, g.guest);
$$;

drop function public.play_move(uuid, int, int, text, int);

create function public.play_move(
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

revoke execute on function public.play_move(uuid, int, int, text, int, int) from public, anon;
grant execute on function public.play_move(uuid, int, int, text, int, int) to authenticated;
