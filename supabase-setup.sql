-- Execute no SQL Editor do Supabase.
-- Um registro JSON por usuário; RLS impede leitura ou alteração de dados de terceiros.
create table if not exists public.teacher_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.teacher_data enable row level security;

drop policy if exists "Professores leem seus próprios dados" on public.teacher_data;
create policy "Professores leem seus próprios dados"
on public.teacher_data for select to authenticated
using (auth.uid() = user_id);

drop policy if exists "Professores criam seus próprios dados" on public.teacher_data;
create policy "Professores criam seus próprios dados"
on public.teacher_data for insert to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Professores atualizam seus próprios dados" on public.teacher_data;
create policy "Professores atualizam seus próprios dados"
on public.teacher_data for update to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Não crie política pública/anon para esta tabela.
