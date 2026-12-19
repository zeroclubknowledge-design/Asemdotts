-- Asemdotts waitlist table. Run once in your Supabase project: SQL Editor > New query > paste > Run.
-- The page may add rows; it can never read, change or delete them. You read them in the dashboard.

create table if not exists public.waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$'),
  code       text not null check (code ~ '^ASD-[A-Z2-9]{4}-[A-Z2-9]{4}$'),  -- their pass code
  ref        text check (ref is null or ref ~ '^[A-Z2-9]{8}$'),              -- the pass code of whoever invited them
  created_at timestamptz not null default now()
);

-- One row per email, whatever its capitals. A second sign-up gets a 409, which the page treats as "already in".
create unique index if not exists waitlist_email_key on public.waitlist (lower(email));
create index if not exists waitlist_ref_idx on public.waitlist (ref) where ref is not null;

-- Row level security: visitors may insert and nothing else.
alter table public.waitlist enable row level security;
revoke all on table public.waitlist from anon, authenticated;
grant insert on table public.waitlist to anon;
drop policy if exists "Anyone can join the waitlist" on public.waitlist;
create policy "Anyone can join the waitlist" on public.waitlist for insert to anon with check (true);

-- Handy queries for later (run them in the SQL Editor):
--   select count(*) from public.waitlist;
--   select email, created_at from public.waitlist order by created_at;
--   -- who brought in the most people:
--   select w.email, count(r.*) as invited
--     from public.waitlist w join public.waitlist r on r.ref = replace(substr(w.code, 5), '-', '')
--    group by w.email order by invited desc;
