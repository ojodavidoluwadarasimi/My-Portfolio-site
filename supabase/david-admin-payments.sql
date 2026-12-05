-- DAVID learning review and one-time Paystack payment records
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

create table if not exists public.david_payment_events (
 id uuid primary key default gen_random_uuid(),
 provider_event_id text unique,
 event_type text not null,
 reference text,
 payload jsonb not null default '{}'::jsonb,
 received_at timestamptz not null default now()
);
alter table public.david_payment_events enable row level security;
-- No visitor policies. Knowledge, payment and event records are accessed only by
-- server-side service-role functions after the relevant authorization checks.


-- Private diagnostic log for DAVID failures. Only service-role APIs and the
-- authenticated administrator endpoint may access these records.
create table if not exists public.david_issue_logs (
 id uuid primary key default gen_random_uuid(),
 provider text not null default 'internal',
 operation text not null default 'chat',
 severity text not null default 'error' check(severity in ('warning','error','critical')),
 user_message text,
 error_message text not null,
 error_stack text,
 http_status integer,
 request_id text,
 metadata jsonb not null default '{}'::jsonb,
 resolved boolean not null default false,
 created_at timestamptz not null default now(),
 resolved_at timestamptz
);
create index if not exists david_issue_logs_created_idx on public.david_issue_logs(created_at desc);
create index if not exists david_issue_logs_resolved_idx on public.david_issue_logs(resolved,created_at desc);
alter table public.david_issue_logs enable row level security;
