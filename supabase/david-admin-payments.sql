-- DAVID one-time Paystack payments
create table if not exists public.david_payments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references auth.users(id) on delete set null,
 customer_email text not null,
 reference text unique not null,
 currency text not null check(currency in ('NGN','USD')),
 amount integer not null check(amount>0),
 product_name text not null default 'DAVID access',
 status text not null default 'pending' check(status in ('pending','success','failed','refunded')),
 paid_at timestamptz,
 gateway_response jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists david_payments_status_created_idx on public.david_payments(status,created_at desc);
alter table public.david_payments enable row level security;
-- No public policies. Server-side service role only.
