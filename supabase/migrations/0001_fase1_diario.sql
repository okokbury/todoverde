-- TodoVerde, Fase 1: diário de cultivo. Cada usuário só acessa as próprias linhas (RLS).
create table public.espacos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  tipo text not null default 'externo' check (tipo in ('tenda','sala','externo')),
  largura_cm int, profundidade_cm int, altura_cm int,
  luz_modelo text, luz_w int,
  created_at timestamptz not null default now()
);

create table public.geneticas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  banco text,
  tipo text not null default 'foto' check (tipo in ('foto','auto')),
  flor_dias_min int, flor_dias_max int,
  notas text,
  created_at timestamptz not null default now()
);

create table public.ciclos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  espaco_id uuid references public.espacos on delete set null,
  substrato text,
  inicio date not null default current_date,
  fim date,
  created_at timestamptz not null default now()
);

create table public.plantas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ciclo_id uuid references public.ciclos on delete cascade,
  genetica_id uuid references public.geneticas on delete set null,
  apelido text not null,
  origem text not null default 'semente' check (origem in ('semente','clone','mae')),
  vaso_l numeric,
  fase text not null default 'germinacao' check (fase in ('germinacao','vegetacao','floracao','secagem','cura','finalizada')),
  data_germinacao date not null default current_date,
  data_vegetacao date, data_floracao date, data_colheita date, data_cura date, data_fim date,
  peso_umido_g numeric, peso_trim_g numeric, peso_seco_g numeric,
  notas text,
  created_at timestamptz not null default now()
);

create table public.registros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  planta_id uuid not null references public.plantas on delete cascade,
  data timestamptz not null default now(),
  acoes text[] not null default '{}',
  volume_l numeric, ph_entrada numeric, ec_entrada numeric, ph_runoff numeric, ec_runoff numeric,
  altura_cm numeric, temp_c numeric, ur numeric, peso_g numeric,
  nota text
);

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  planta_id uuid not null references public.plantas on delete cascade,
  registro_id uuid references public.registros on delete cascade,
  caminho text not null,
  tipo text not null default 'geral' check (tipo in ('geral','macro','tricoma','praga')),
  created_at timestamptz not null default now()
);

create index on public.espacos (user_id);
create index on public.geneticas (user_id);
create index on public.ciclos (user_id);
create index on public.ciclos (espaco_id);
create index on public.plantas (user_id);
create index on public.plantas (ciclo_id);
create index on public.plantas (genetica_id);
create index on public.registros (planta_id, data desc);
create index on public.registros (user_id);
create index on public.fotos (planta_id, created_at desc);
create index on public.fotos (registro_id);
create index on public.fotos (user_id);
create index on public.fotos (caminho);

do $$
declare t text;
begin
  foreach t in array array['espacos','geneticas','ciclos','plantas','registros','fotos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "dono" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- fotos privadas, uma pasta por usuário: <user_id>/<arquivo>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 10485760, array['image/jpeg','image/png','image/webp']);

create policy "fotos do dono" on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);
