-- AI drafts (release 7). Applied to the test project "RevPilot test" on 2026-12-23. Not yet on live.
-- On live, the members table already exists: skip the first block there.

create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  pm text not null,
  role text not null default 'Project manager'
);
alter table public.members enable row level security;
create policy "read own member row" on public.members for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = (select auth.uid()) and role = 'Super admin');
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = (select auth.uid()));
$$;

-- One row of AI settings for the agency. Off until an Owner turns it on.
create table if not exists public.ai_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  daily_cap int not null default 20 check (daily_cap between 1 and 200),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
insert into public.ai_settings (id) values (1) on conflict do nothing;
alter table public.ai_settings enable row level security;
create policy "members read ai settings" on public.ai_settings for select to authenticated using ((select public.is_member()));
create policy "owners change ai settings" on public.ai_settings for update to authenticated using ((select public.is_owner())) with check ((select public.is_owner()));

-- Drafts used per person per day. People can read their own; only the server function changes it.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  drafts int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
create policy "read own ai usage" on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.ai_take_draft(uid uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare s public.ai_settings; used int; today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not exists (select 1 from public.members where user_id = uid) then return json_build_object('status', 'not-member'); end if;
  select * into s from public.ai_settings where id = 1;
  if not s.enabled then return json_build_object('status', 'off'); end if;
  insert into public.ai_usage (user_id, day, drafts) values (uid, today, 0) on conflict do nothing;
  select drafts into used from public.ai_usage where user_id = uid and day = today for update;
  if used >= s.daily_cap then return json_build_object('status', 'cap', 'cap', s.daily_cap); end if;
  update public.ai_usage set drafts = drafts + 1 where user_id = uid and day = today;
  return json_build_object('status', 'ok', 'left', s.daily_cap - used - 1);
end $$;

create or replace function public.ai_give_back_draft(uid uuid) returns void
language sql security definer set search_path = '' as $$
  update public.ai_usage set drafts = greatest(drafts - 1, 0)
  where user_id = uid and day = (now() at time zone 'Asia/Dhaka')::date;
$$;

revoke all on function public.is_owner(), public.is_member() from public, anon;
grant execute on function public.is_owner(), public.is_member() to authenticated;
revoke all on function public.ai_take_draft(uuid), public.ai_give_back_draft(uuid) from public, anon, authenticated;
grant execute on function public.ai_take_draft(uuid), public.ai_give_back_draft(uuid) to service_role;
