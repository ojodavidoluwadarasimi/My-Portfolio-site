-- DAVID AI conversation storage
-- Run this script in Supabase Dashboard -> SQL Editor.
create table if not exists public.david_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.david_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.david_conversations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists david_conversations_owner_updated_idx on public.david_conversations(owner_id, updated_at desc);
create index if not exists david_messages_conversation_created_idx on public.david_messages(conversation_id, created_at);
alter table public.david_conversations enable row level security;
alter table public.david_messages enable row level security;
drop policy if exists "Visitors manage their own DAVID conversations" on public.david_conversations;
create policy "Visitors manage their own DAVID conversations" on public.david_conversations
for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "Visitors manage their own DAVID messages" on public.david_messages;
create policy "Visitors manage their own DAVID messages" on public.david_messages
for all to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create or replace function public.set_david_conversation_updated_at()
returns trigger language plpgsql as $$
begin
  update public.david_conversations set updated_at = now() where id = new.conversation_id;
  return new;
end; $$;
drop trigger if exists david_message_updated_at on public.david_messages;
create trigger david_message_updated_at after insert on public.david_messages
for each row execute function public.set_david_conversation_updated_at();

-- Private bucket for user attachments (50 MB per file).
insert into storage.buckets (id, name, public, file_size_limit)
values ('david-attachments', 'david-attachments', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

drop policy if exists "DAVID users upload own attachments" on storage.objects;
create policy "DAVID users upload own attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'david-attachments'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "DAVID users read own attachments" on storage.objects;
create policy "DAVID users read own attachments"
on storage.objects for select to authenticated
using (
  bucket_id = 'david-attachments'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "DAVID users delete own attachments" on storage.objects;
create policy "DAVID users delete own attachments"
on storage.objects for delete to authenticated
using (
  bucket_id = 'david-attachments'
  and (storage.foldername(name))[1] = auth.uid()::text
);
