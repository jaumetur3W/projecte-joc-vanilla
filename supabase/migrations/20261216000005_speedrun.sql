-- Speedrun: una persona sola ha d'omplir el tauler xicotet el més ràpid possible.
--
-- Com es guarda:
--   speedrun_boards: taulers preparats. Cada setmana en toca un, el mateix per a tots.
--   speedruns:       un intent. El temps és finished_at - started_at, i els dos els
--                    posa el servidor: el navegador no envia mai cap temps.
--   speedrun_moves:  les línies dibuixades en eixe intent.

create table public.speedrun_boards (
  id int primary key,
  letters jsonb not null check (jsonb_array_length(letters) = 9 and public.valid_letters(letters, 'small'))
);

create table public.speedruns (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.profiles (id) on delete cascade,
  week date not null,
  started_at timestamptz not null,
  finished_at timestamptz
);

create index speedruns_by_week on public.speedruns (week) where finished_at is not null;

create table public.speedrun_moves (
  run_id uuid not null references public.speedruns (id) on delete cascade,
  from_node int not null,
  to_node int not null,
  word text not null,
  primary key (run_id, word)
);

create unique index speedrun_moves_one_per_edge
  on public.speedrun_moves (run_id, least(from_node, to_node), greatest(from_node, to_node));

alter table public.speedrun_boards enable row level security;
alter table public.speedruns enable row level security;
alter table public.speedrun_moves enable row level security;

-- La setmana s'identifica pel seu dilluns, en hora d'Espanya.
create function public.speedrun_week()
returns date language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Europe/Madrid')::date;
$$;

create function public.start_speedrun()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_week date := public.speedrun_week();
  v_letters jsonb;
  v_run public.speedruns;
begin
  if auth.uid() is null then raise exception 'not-logged-in'; end if;
  select letters into v_letters from public.speedrun_boards
    where id = ((v_week - date '2026-01-05') / 7) % (select count(*) from public.speedrun_boards);
  -- Els intents deixats a mitges no servixen per a res.
  delete from public.speedruns where player = auth.uid() and finished_at is null;
  insert into public.speedruns (player, week, started_at)
    values (auth.uid(), v_week, clock_timestamp() + interval '3 seconds') returning * into v_run;
  return jsonb_build_object(
    'id', v_run.id, 'letters', v_letters, 'week', v_week,
    'startedAt', floor(extract(epoch from v_run.started_at) * 1000),
    'now', floor(extract(epoch from clock_timestamp()) * 1000));
end $$;

-- Torna el temps en ms si amb esta línia s'ha acabat el tauler, o null si encara en falten.
create function public.speedrun_move(p_id uuid, p_from int, p_to int, p_word text)
returns int language plpgsql security definer set search_path = '' as $$
declare
  s public.speedruns;
  v_letters jsonb;
  v_now timestamptz;
begin
  select * into s from public.speedruns where id = p_id and player = auth.uid() for update;
  if not found then raise exception 'not-your-game'; end if;

  -- Si es va perdre la resposta i el navegador ho torna a enviar, no és un error.
  if exists (select 1 from public.speedrun_moves
      where run_id = p_id and from_node = p_from and to_node = p_to and word = p_word) then
    return round(extract(epoch from s.finished_at - s.started_at) * 1000);
  end if;

  v_now := clock_timestamp();
  if v_now < s.started_at then raise exception 'not-started'; end if;
  if s.finished_at is not null or v_now >= s.started_at + interval '30 minutes' then
    raise exception 'match-finished';
  end if;

  if p_from is null or p_to is null
     or not (p_from between 1 and 7 and p_to between 1 and 7)
     or (p_from / 3 - p_to / 3, p_from % 3 - p_to % 3) not in ((0,1),(0,-1),(1,0),(-1,0),(1,-1),(-1,1)) then
    raise exception 'not-neighbours';
  end if;
  if p_word is null or p_word !~ '^[A-ZÑ]{4,40}$' then raise exception 'too-short'; end if;

  select letters into v_letters from public.speedrun_boards
    where id = ((s.week - date '2026-01-05') / 7) % (select count(*) from public.speedrun_boards);
  if left(p_word, 1) <> v_letters ->> p_from then raise exception 'wrong-start'; end if;
  if right(p_word, 1) <> v_letters ->> p_to then raise exception 'wrong-end'; end if;

  if exists (select 1 from public.speedrun_moves where run_id = p_id
      and least(from_node, to_node) = least(p_from, p_to)
      and greatest(from_node, to_node) = greatest(p_from, p_to)) then
    raise exception 'edge-taken';
  end if;
  if exists (select 1 from public.speedrun_moves where run_id = p_id and word = p_word) then
    raise exception 'already-used';
  end if;

  insert into public.speedrun_moves values (p_id, p_from, p_to, p_word);
  if (select count(*) from public.speedrun_moves where run_id = p_id) < 12 then
    return null;
  end if;
  update public.speedruns set finished_at = v_now where id = p_id;
  return round(extract(epoch from v_now - s.started_at) * 1000);
end $$;

-- El millor temps de cada persona esta setmana: els 20 primers, més qui ho pregunta.
create function public.speedrun_ranking()
returns jsonb language sql security definer set search_path = '' as $$
  with best as (
    select distinct on (player) player, finished_at,
      round(extract(epoch from finished_at - started_at) * 1000)::int as ms
    from public.speedruns
    where week = public.speedrun_week() and finished_at is not null
    order by player, finished_at - started_at, finished_at
  ), ranked as (
    select player, ms, row_number() over (order by ms, finished_at) as pos from best
  )
  select jsonb_build_object(
    'week', public.speedrun_week(),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pos', r.pos, 'username', p.username, 'ms', r.ms,
        'me', coalesce(r.player = auth.uid(), false)) order by r.pos)
      from ranked r join public.profiles p on p.id = r.player
      where r.pos <= 20 or r.player = auth.uid()), '[]'::jsonb));
$$;

revoke execute on function
  public.start_speedrun(), public.speedrun_move(uuid, int, int, text) from public, anon;
grant execute on function
  public.start_speedrun(), public.speedrun_move(uuid, int, int, text) to authenticated;
grant execute on function public.speedrun_ranking() to anon, authenticated;

insert into public.speedrun_boards (id, letters) values
  (0, '[null,"O","D","A","E","O","S","A",null]'),
  (1, '[null,"E","D","O","R","O","A","E",null]'),
  (2, '[null,"A","R","O","C","E","A","O",null]'),
  (3, '[null,"A","O","R","E","A","O","S",null]'),
  (4, '[null,"A","S","D","R","A","A","E",null]'),
  (5, '[null,"A","C","L","S","O","A","E",null]'),
  (6, '[null,"L","A","A","S","L","P","A",null]'),
  (7, '[null,"N","A","S","E","S","C","R",null]'),
  (8, '[null,"E","S","S","N","A","D","E",null]'),
  (9, '[null,"E","N","D","R","E","A","S",null]'),
  (10, '[null,"A","N","L","S","C","A","O",null]'),
  (11, '[null,"A","C","S","R","N","A","E",null]'),
  (12, '[null,"M","A","S","O","D","D","S",null]'),
  (13, '[null,"S","R","T","O","D","A","E",null]'),
  (14, '[null,"P","N","S","E","R","C","A",null]'),
  (15, '[null,"E","O","N","R","C","A","E",null]'),
  (16, '[null,"T","A","O","S","M","D","O",null]'),
  (17, '[null,"M","A","S","O","S","A","R",null]'),
  (18, '[null,"I","E","E","A","D","O","R",null]'),
  (19, '[null,"O","A","S","C","O","R","S",null]'),
  (20, '[null,"O","T","S","A","S","D","E",null]'),
  (21, '[null,"T","A","O","S","E","A","D",null]'),
  (22, '[null,"A","E","O","D","O","R","E",null]'),
  (23, '[null,"T","A","O","S","O","A","E",null]'),
  (24, '[null,"A","D","L","S","O","A","M",null]'),
  (25, '[null,"A","E","O","R","A","D","O",null]'),
  (26, '[null,"S","N","R","A","C","E","O",null]'),
  (27, '[null,"N","D","A","S","E","I","A",null]'),
  (28, '[null,"R","O","O","E","C","C","O",null]'),
  (29, '[null,"A","D","S","O","E","P","A",null]'),
  (30, '[null,"A","N","L","S","R","A","E",null]'),
  (31, '[null,"A","T","T","O","A","S","E",null]'),
  (32, '[null,"O","M","E","A","O","C","E",null]'),
  (33, '[null,"S","D","R","E","R","O","S",null]'),
  (34, '[null,"E","O","N","S","R","E","D",null]'),
  (35, '[null,"E","S","I","A","E","E","S",null]'),
  (36, '[null,"R","O","E","A","M","O","S",null]'),
  (37, '[null,"N","R","C","A","O","N","D",null]'),
  (38, '[null,"E","C","S","A","O","L","S",null]'),
  (39, '[null,"I","O","E","S","A","O","D",null]'),
  (40, '[null,"N","P","A","E","N","D","S",null]'),
  (41, '[null,"O","D","A","E","O","O","A",null]'),
  (42, '[null,"S","R","M","O","S","S","A",null]'),
  (43, '[null,"A","S","O","R","D","A","N",null]'),
  (44, '[null,"N","P","S","A","S","E","C",null]'),
  (45, '[null,"S","A","R","N","D","A","R",null]'),
  (46, '[null,"E","O","O","R","E","A","O",null]'),
  (47, '[null,"P","E","A","O","R","S","E",null]'),
  (48, '[null,"E","R","O","A","D","E","O",null]'),
  (49, '[null,"N","S","D","E","A","A","D",null]'),
  (50, '[null,"N","R","E","D","E","O","S",null]'),
  (51, '[null,"M","O","O","S","E","T","O",null]'),
  (52, '[null,"T","O","A","S","T","E","O",null]'),
  (53, '[null,"E","R","N","A","S","E","N",null]'),
  (54, '[null,"E","A","D","S","C","A","O",null]'),
  (55, '[null,"R","A","N","E","S","C","O",null]'),
  (56, '[null,"A","R","D","E","C","N","A",null]'),
  (57, '[null,"O","S","E","R","C","A","N",null]'),
  (58, '[null,"T","A","O","S","R","A","C",null]'),
  (59, '[null,"A","N","R","E","A","N","D",null]'),
  (60, '[null,"R","S","S","O","E","E","P",null]'),
  (61, '[null,"O","I","C","S","E","A","C",null]'),
  (62, '[null,"T","S","A","O","A","E","R",null]'),
  (63, '[null,"O","S","S","D","A","A","E",null]'),
  (64, '[null,"O","E","E","D","O","S","E",null]'),
  (65, '[null,"E","R","A","S","N","C","E",null]'),
  (66, '[null,"M","A","A","S","R","T","A",null]'),
  (67, '[null,"T","A","S","O","E","A","S",null]'),
  (68, '[null,"E","A","A","O","E","E","R",null]'),
  (69, '[null,"T","S","A","O","A","R","E",null]'),
  (70, '[null,"N","E","C","S","N","O","E",null]'),
  (71, '[null,"T","A","A","O","S","R","E",null]'),
  (72, '[null,"A","E","M","S","R","O","A",null]'),
  (73, '[null,"E","N","A","P","S","E","O",null]'),
  (74, '[null,"A","L","O","S","A","I","O",null]'),
  (75, '[null,"T","O","A","S","A","C","N",null]'),
  (76, '[null,"O","A","R","E","D","S","A",null]'),
  (77, '[null,"D","S","O","R","E","A","S",null]'),
  (78, '[null,"D","S","A","N","A","D","S",null]'),
  (79, '[null,"M","O","A","S","R","C","A",null]'),
  (80, '[null,"A","L","E","S","A","D","E",null]'),
  (81, '[null,"C","A","R","S","L","D","A",null]'),
  (82, '[null,"O","T","C","A","O","E","S",null]'),
  (83, '[null,"P","N","A","E","P","O","A",null]'),
  (84, '[null,"O","R","A","S","A","T","O",null]'),
  (85, '[null,"S","E","R","A","R","N","C",null]'),
  (86, '[null,"O","C","E","A","E","R","C",null]'),
  (87, '[null,"S","O","E","P","E","A","N",null]'),
  (88, '[null,"I","O","S","A","R","M","S",null]'),
  (89, '[null,"A","O","E","S","A","A","E",null]'),
  (90, '[null,"C","E","N","A","S","E","D",null]'),
  (91, '[null,"A","C","L","S","A","A","E",null]'),
  (92, '[null,"C","R","A","O","E","T","A",null]'),
  (93, '[null,"M","S","O","A","M","E","O",null]'),
  (94, '[null,"E","A","S","O","R","R","E",null]'),
  (95, '[null,"A","N","M","S","A","A","E",null]'),
  (96, '[null,"E","S","A","O","C","S","R",null]'),
  (97, '[null,"E","N","N","S","R","A","N",null]'),
  (98, '[null,"O","E","E","A","C","R","E",null]'),
  (99, '[null,"P","N","N","A","C","R","S",null]'),
  (100, '[null,"S","N","R","C","S","S","N",null]'),
  (101, '[null,"C","A","R","E","O","C","S",null]'),
  (102, '[null,"S","N","E","R","C","S","O",null]'),
  (103, '[null,"D","O","E","S","I","C","E",null]');
