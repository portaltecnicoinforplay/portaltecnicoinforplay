-- InforPlay CRM — rode no SQL Editor do Supabase (uma vez).
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  name text not null,
  phone text not null,
  source text not null default 'Outro',        -- Meta Ads | Google Ads | Orgânico | Indicação | Outro
  campaign text,                               -- nome da campanha
  ad text,                                     -- anúncio/criativo
  interest text,                               -- serviço/produto de interesse
  value numeric(12,2),                         -- valor estimado/fechado
  stage text not null default 'novo'
    check (stage in ('novo','atendimento','orcamento','negociacao','ganho','perdido')),
  notes text,
  next_action text,
  next_action_at timestamptz,
  lost_reason text,
  owner uuid default auth.uid()
);
create index if not exists leads_stage_idx on public.leads(stage);
create index if not exists leads_phone_idx on public.leads(phone);
create index if not exists leads_next_idx on public.leads(next_action_at);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null default 'nota',           -- nota | etapa | sistema
  text text not null,
  user_id uuid default auth.uid()
);
create index if not exists activities_lead_idx on public.activities(lead_id, created_at desc);

create or replace function public.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;
drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads
  for each row execute function public.touch_updated_at();

-- Segurança: só usuários logados acessam. Equipe pequena = todos veem tudo.
alter table public.leads enable row level security;
alter table public.activities enable row level security;
drop policy if exists "auth all leads" on public.leads;
drop policy if exists "auth all activities" on public.activities;
create policy "auth all leads" on public.leads for all to authenticated using (true) with check (true);
create policy "auth all activities" on public.activities for all to authenticated using (true) with check (true);

-- ===== Usuários / responsável pelo lead =====
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null
);
alter table public.profiles enable row level security;
drop policy if exists "profiles read" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles read" on public.profiles for select to authenticated using (true);
create policy "profiles update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Cria o perfil automaticamente quando um usuário é criado.
-- Nome vem do campo "User Metadata" {"name":"Maria"}; se vazio, usa o começo do e-mail.
create or replace function public.handle_new_user() returns trigger as $$
begin
  insert into public.profiles(id,name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'name',''), split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end; $$ language plpgsql security definer set search_path = public;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Perfis para usuários que já existiam antes deste bloco:
insert into public.profiles(id,name)
select id, coalesce(nullif(raw_user_meta_data->>'name',''), split_part(email,'@',1)) from auth.users
on conflict (id) do nothing;

-- ===== Painel gerencial: datas de 1º contato e de fechamento =====
-- (idempotente; rode também em bancos já existentes)
alter table public.leads add column if not exists first_contact_at timestamptz;
alter table public.leads add column if not exists closed_at timestamptz;
