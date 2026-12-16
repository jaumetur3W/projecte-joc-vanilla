-- Perfils públics dels jugadors. Els usuaris (email i contrasenya) els guarda
-- Supabase en auth.users; ací només va el que poden veure els altres.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);

-- Row Level Security: tothom pot llegir els noms (per al ranking) i, com que
-- no hi ha cap policy d'insert, update ni delete, ningú pot escriure des del navegador.
alter table public.profiles enable row level security;

create policy "Els perfils són públics"
  on public.profiles for select
  using (true);

-- Quan es registra algú, es crea el seu perfil automàticament amb el nom
-- que ha triat. Si el nom està agafat o no és vàlid, el registre falla sencer.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
