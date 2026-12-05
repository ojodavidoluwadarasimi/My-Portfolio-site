create table if not exists public.project_studio_orders (
 id uuid primary key default gen_random_uuid(),
 email text not null,
 brief jsonb not null,
 project jsonb not null,
 access_token_hash text not null,
 payment_reference text not null unique,
 currency text not null check(currency='USD'),
 amount_minor integer not null check(amount_minor=2000),
 status text not null default 'pending' check(status in ('pending','paid','refunded','expired')),
 paid_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists project_studio_orders_created_at_idx on public.project_studio_orders(created_at desc);
alter table public.project_studio_orders enable row level security;
revoke all on public.project_studio_orders from anon, authenticated;
-- Only the Vercel API may access this table with the Supabase service-role key.
