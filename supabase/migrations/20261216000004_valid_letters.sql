-- Les lletres del tauler les envia qui crea la partida, així que no ens en podem fiar:
-- cada casella ha de ser una sola lletra (A-Z o Ñ), o null si queda fora de l'hexàgon.
create function public.valid_letters(p_letters jsonb, p_size text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(
    case
      when jsonb_typeof(value) = 'string' then (value #>> '{}') ~ '^[A-ZÑ]$'
      when jsonb_typeof(value) = 'null' then
        not ((i - 1) / (2 * r + 1) + (i - 1) % (2 * r + 1) between r and 3 * r)
      else false
    end), false)
  from jsonb_array_elements(p_letters) with ordinality as cell(value, i),
    (select case p_size when 'small' then 1 when 'medium' then 2 else 3 end as r) as board;
$$;

-- "not valid": s'aplica a tot el que s'escriga des d'ara sense esborrar les partides antigues.
alter table public.games
  add constraint games_valid_letters check (public.valid_letters(letters, size)) not valid;
