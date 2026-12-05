-- DAVID administration, learning review and subscriptions
create table if not exists public.david_knowledge (
 id uuid primary key default gen_random_uuid(),
 title text not null,
 content text not null,
 source_conversation_id uuid references public.david_conversations(id) on delete set null,
 status text not null default 'pending' check(status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz
);
create index if not exists david_knowledge_status_created_idx on public.david_knowledge(status,created_at desc);
alter table public.david_knowledge enable row level security;
-- No public/visitor policies: only server-side service-role admin APIs can access knowledge.

create table if not exists public.david_subscriptions (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references auth.users(id) on delete set null,
 customer_email text not null,
 provider text not null default 'paystack',
 reference text unique not null,
 subscription_code text,
 customer_code text,
 plan_code text,
 currency text not null check(currency in ('NGN','USD')),
 amount integer not null,
 interval text not null check(interval in ('monthly','annually')),
 status text not null default 'pending' check(status in ('pending','active','past_due','cancelled','expired')),
 access_until timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists david_subscriptions_email_status_idx on public.david_subscriptions(customer_email,status);

create table if not exists public.david_payment_events (
 id uuid primary key default gen_random_uuid(),
 provider_event_id text unique,
 event_type text not null,
 reference text,
 payload jsonb not null default '{}'::jsonb,
 received_at timestamptz not null default now()
);
alter table public.david_subscriptions enable row level security;
alter table public.david_payment_events enable row level security;
-- Subscription and payment-event rows are server-only. No client policies.

-- Knowledge is deliberately not exposed to visitor sessions. Admin APIs use service-role access
-- only after validating the exact admin email and Supabase access token.


-- Admin-managed catalogue of recurring Paystack plans.
create table if not exists public.david_plans (
 plan_code text primary key,
 name text not null,
 currency text not null check(currency in ('NGN','USD')),
 amount integer not null check(amount>0),
 interval text not null,
 active boolean not null default true,
 provider_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.david_plans enable row level security;
-- No visitor policies. Plan catalogue is server-only.


-- Admin-managed catalogue of recurring Paystack plans.
create table if not exists public.david_plans (
 plan_code text primary key,
 name text not null,
 currency text not null check(currency in ('NGN','USD')),
 amount integer not null check(amount>0),
 interval text not null,
 active boolean not null default true,
 provider_payload jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.david_plans enable row level security;
-- No visitor policies. Plan catalogue is server-only.
