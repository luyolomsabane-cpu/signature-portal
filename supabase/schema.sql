-- Signature operations portal: database schema.
-- Run once in Supabase: SQL Editor > New query > paste this file > Run.
-- Then add the team in the "team" table (see the bottom of this file).

-- ---------- Team and roles ----------
-- Only emails listed here can use the portal.
-- role 'owner' sees everything; 'assistant' sees shoots, jobs and knowledge, no money or admin.
create table if not exists public.team (
  email text primary key,
  name text not null,
  role text not null check (role in ('owner', 'assistant'))
);

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.team where lower(email) = lower(auth.jwt() ->> 'email')
$$;

create or replace function public.is_member() returns boolean
language sql stable as $$ select public.my_role() is not null $$;

create or replace function public.is_owner() returns boolean
language sql stable as $$ select public.my_role() = 'owner' $$;

alter table public.team enable row level security;
drop policy if exists team_read on public.team;
create policy team_read on public.team for select using (public.is_member());
drop policy if exists team_write on public.team;
create policy team_write on public.team for all using (public.is_owner()) with check (public.is_owner());

-- ---------- Jobs (no money here, so assistants can see them) ----------
create table if not exists public.jobs (
  id bigint generated always as identity primary key,
  client text not null,
  first_name text,
  service text not null default 'Weddings'
    check (service in ('Weddings', 'Corporate', 'Special Occasions', 'Studio Shoots', 'Real Estate')),
  package text,
  shoot_date date,
  start_time time,
  hours numeric(4,1),
  location text,
  source text,
  stage smallint not null default 0 check (stage between 0 and 6),
  -- 0 Enquiry, 1 Quoted, 2 Deposit paid, 3 Shot, 4 Editing, 5 Delivered, 6 Paid in full
  due_date date,
  pixieset_url text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.jobs enable row level security;
drop policy if exists jobs_all on public.jobs;
create policy jobs_all on public.jobs for all using (public.is_member()) with check (public.is_member());

-- ---------- Money per job (owners only) ----------
create table if not exists public.job_money (
  job_id bigint primary key references public.jobs(id) on delete cascade,
  total numeric(12,2) not null default 0,
  deposit numeric(12,2) not null default 0,
  invoice_sent date
);

alter table public.job_money enable row level security;
drop policy if exists job_money_all on public.job_money;
create policy job_money_all on public.job_money for all using (public.is_owner()) with check (public.is_owner());

-- Payments received. job_id is optional, so a Pixieset export can be imported as-is.
create table if not exists public.payments (
  id bigint generated always as identity primary key,
  job_id bigint references public.jobs(id) on delete set null,
  paid_on date not null,
  client text,
  invoice text,
  method text,
  amount numeric(12,2) not null,
  created_at timestamptz not null default now(),
  unique (paid_on, invoice, amount, client)
);

alter table public.payments enable row level security;
drop policy if exists payments_all on public.payments;
create policy payments_all on public.payments for all using (public.is_owner()) with check (public.is_owner());

-- Rule: a job can't be at Deposit paid or later without a deposit recorded.
-- Checked on the database, so nobody can skip it.
create or replace function public.check_deposit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.stage >= 2 and coalesce(old.stage, 0) < 2 then
    if not exists (select 1 from public.job_money m where m.job_id = new.id and m.deposit > 0) then
      raise exception 'DEPOSIT_REQUIRED';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists jobs_deposit on public.jobs;
create trigger jobs_deposit before update on public.jobs
  for each row execute function public.check_deposit();

-- ---------- Expenses and monthly costs (owners only) ----------
create table if not exists public.expenses (
  id bigint generated always as identity primary key,
  spent_on date not null,
  amount numeric(12,2) not null,
  category text not null,
  service text default 'General',
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.recurring_costs (
  id bigint generated always as identity primary key,
  name text not null,
  amount numeric(12,2) not null,
  category text not null,
  start_date date not null,
  end_date date
);

alter table public.expenses enable row level security;
alter table public.recurring_costs enable row level security;
drop policy if exists expenses_all on public.expenses;
create policy expenses_all on public.expenses for all using (public.is_owner()) with check (public.is_owner());
drop policy if exists recurring_all on public.recurring_costs;
create policy recurring_all on public.recurring_costs for all using (public.is_owner()) with check (public.is_owner());

-- ---------- Business admin deadlines (owners only) ----------
create table if not exists public.deadlines (
  id bigint generated always as identity primary key,
  what text not null,
  authority text not null default 'SARS',
  due_date date not null,
  done boolean not null default false
);

alter table public.deadlines enable row level security;
drop policy if exists deadlines_all on public.deadlines;
create policy deadlines_all on public.deadlines for all using (public.is_owner()) with check (public.is_owner());

-- ---------- Knowledge (everyone reads, owners write) ----------
create table if not exists public.knowledge (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('Price guide', 'Email template', 'Checklist')),
  title text not null,
  body text not null,
  updated_at timestamptz not null default now()
);

alter table public.knowledge enable row level security;
drop policy if exists knowledge_read on public.knowledge;
create policy knowledge_read on public.knowledge for select using (public.is_member());
drop policy if exists knowledge_write on public.knowledge;
create policy knowledge_write on public.knowledge for all using (public.is_owner()) with check (public.is_owner());

-- ---------- Growth: follower counts (everyone reads, owners write) ----------
create table if not exists public.followers (
  id bigint generated always as identity primary key,
  platform text not null,
  month date not null,
  count integer not null,
  unique (platform, month)
);

alter table public.followers enable row level security;
drop policy if exists followers_read on public.followers;
create policy followers_read on public.followers for select using (public.is_member());
drop policy if exists followers_write on public.followers;
create policy followers_write on public.followers for all using (public.is_owner()) with check (public.is_owner());

-- ---------- Starting content ----------
insert into public.knowledge (kind, title, body)
select * from (values
 ('Price guide', '2026 Wedding Investment Guide', E'Photography: Azalea R7 800 (6 hrs, about 400 images), Magnolia R11 100 (8 hrs, about 650 images, 28-page book).\nVideo: Azalea R7 200, Magnolia R13 600.\nPhoto and video: Azalea R15 000, Magnolia R25 600.\nExtras: engagement shoot R1 300, extra hour photo R1 300, extra hour video R1 500. Travel R9/km outside PE.\nPayment: 25% reserves the date, 50% at least 30 days before, balance 14 days before.'),
 ('Price guide', '2026 Special Occasions Price Guide', E'Photo or video: Classic R1 500 (1 hr), Gold R4 500 (3 hrs), Platinum R7 500 (5 hrs).\nBoth together: R3 000, R9 000, R15 000.\nStudio: R1 600 for 1 hour.\nPhotobook R750, extra pages R30, extra photographer or videographer R1 000/hr.\nBooking: 50% deposit, balance on the day.'),
 ('Email template', 'Enquiry reply', E'Hi {first},\n\nThank you for reaching out to us. Kindly find attached our price guide for {service}.\n\nLet us know what you decide, and we will check the date for you.\n\nLooking forward to hearing from you.\n\nKind regards\nLuyolo and Sally'),
 ('Email template', 'Sneak peek ready', E'Hi {first},\n\nYour sneak peek is ready. We loved being part of your special day.\n\nThe full gallery will follow, and we will let you know as soon as it is ready.\n\nKind regards\nLuyolo and Sally'),
 ('Email template', 'Invoice', E'Hi {first},\n\nKindly find attached your invoice. The deposit secures your date.\n\nOnce it is in, we will set up a meeting to plan the day.\n\nKind regards\nLuyolo and Sally'),
 ('Checklist', 'Wedding day checklist', E'Brief, timeline and venue confirmed in writing\nDeposit and 50% payment received\nBatteries charged, cards formatted, backups packed\nShot list from the couple\nArrive 30 minutes early\nBack up cards the same night'),
 ('Checklist', 'Corporate job checklist', E'Brief, date, location and start time in writing\nPurchase order or deposit received\nContact person and number on the day\nDelivery format agreed\nInvoice sent the day after the shoot')
) as v(kind, title, body)
where not exists (select 1 from public.knowledge);

insert into public.recurring_costs (name, amount, category, start_date)
select * from (values
 ('Adobe Lightroom (1TB)', 157.55, 'Software and subscriptions', date '2026-01-16'),
 ('Axxess Windows Hosting XL (signaturefp.co.za)', 325, 'Internet, hosting and phone', date '2026-01-18'),
 ('Axxess Max Home Internet Combo', 699, 'Internet, hosting and phone', date '2026-01-18'),
 ('Pixieset Suite Pro', 887, 'Software and subscriptions', date '2026-01-12'),
 ('Car installment', 4458, 'Travel and fuel', date '2026-01-01'),
 ('Car insurance', 770.91, 'Travel and fuel', date '2026-01-01'),
 ('Equipment insurance', 880, 'Equipment and gear', date '2026-01-01'),
 ('Fuel (monthly estimate)', 2000, 'Travel and fuel', date '2026-01-01')
) as v(name, amount, category, start_date)
where not exists (select 1 from public.recurring_costs);

-- ---------- Your team ----------
-- Replace the emails below with the Google accounts each person signs in with, then run again.
-- insert into public.team (email, name, role) values
--   ('luyolo@example.com', 'Luyolo', 'owner'),
--   ('sally@example.com', 'Sally', 'owner'),
--   ('lihle@example.com', 'Lihle', 'assistant')
-- on conflict (email) do update set name = excluded.name, role = excluded.role;
