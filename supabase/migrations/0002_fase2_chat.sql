-- TodoVerde, Fase 2: conversas com a IA.
create table public.conversas_ia (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  planta_id uuid references public.plantas on delete cascade,
  titulo text not null,
  created_at timestamptz not null default now()
);

create table public.mensagens_ia (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  conversa_id uuid not null references public.conversas_ia on delete cascade,
  papel text not null check (papel in ('user','model')),
  texto text not null,
  fotos text[] not null default '{}',
  modo text check (modo in ('rapido','completo')),
  modelo text,
  created_at timestamptz not null default now()
);

create index on public.conversas_ia (user_id, created_at desc);
create index on public.conversas_ia (planta_id);
create index on public.mensagens_ia (conversa_id, created_at);
create index on public.mensagens_ia (user_id, created_at);

alter table public.conversas_ia enable row level security;
alter table public.mensagens_ia enable row level security;
create policy "dono" on public.conversas_ia for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "dono" on public.mensagens_ia for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
