-- RevPilot 2.0 data (releases 2 to 8). Applied to the test project first. Only adds tables: the old app's
-- "projects" and "members" tables are untouched, which is why the new projects table is "projects_v2".
-- Who may see and change what is decided here, not only in the app.

create table if not exists public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  currency text not null default 'USD',
  lists jsonb not null default '{"jobTitles":[],"projectTypes":[],"bookingRoles":[]}',
  notifications jsonb not null default '{"morningEmail":false,"ownerAlertDays":3}',
  created_at timestamptz not null default now()
);

create table if not exists public.org_members (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text,
  roles text[] not null check (roles <@ array['Owner','Admin','Project manager','Finance','Resource manager','Team member'] and cardinality(roles) > 0),
  job_title text,
  amounts text not null default 'hidden' check (amounts in ('all','own','hidden')),
  status text not null default 'active' check (status in ('active','invited','removed')),
  capacity int not null default 40 check (capacity between 0 and 80),
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);
create index if not exists org_members_user on public.org_members(user_id);

-- Helpers. They run with the owner's rights so the rules below can use them without loops.
create or replace function public.my_member(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.org_members where org_id = p_org and user_id = (select auth.uid()) and status = 'active';
$$;
create or replace function public.has_role(p_org uuid, p_role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members where org_id = p_org and user_id = (select auth.uid()) and status = 'active'
    and ('Owner' = any(roles) or p_role = any(roles)));
$$;
create or replace function public.my_amounts(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select amounts from public.org_members where org_id = p_org and user_id = (select auth.uid()) and status = 'active';
$$;

create table if not exists public.projects_v2 (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  manager_id uuid not null references public.org_members(id),
  team_ids uuid[] not null default '{}',
  stage text not null default 'active' check (stage in ('active','paused','completed','closed','cancelled')),
  archived boolean not null default false,
  data jsonb not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_v2_org on public.projects_v2(org_id);

create table if not exists public.project_money (
  project_id uuid primary key references public.projects_v2(id) on delete cascade,
  org_id uuid not null references public.orgs(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create or replace function public.can_open_project(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects_v2 p where p.id = p_id and (
    public.has_role(p.org_id, 'Admin') or public.has_role(p.org_id, 'Finance') or public.has_role(p.org_id, 'Resource manager')
    or p.manager_id = public.my_member(p.org_id) or public.my_member(p.org_id) = any(p.team_ids)));
$$;
create or replace function public.can_manage_project(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects_v2 p where p.id = p_id and (
    public.has_role(p.org_id, 'Admin') or (public.has_role(p.org_id, 'Project manager') and p.manager_id = public.my_member(p.org_id))));
$$;
create or replace function public.can_see_money(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.projects_v2 p where p.id = p_id and public.can_open_project(p.id) and (
    public.my_amounts(p.org_id) = 'all' or (public.my_amounts(p.org_id) = 'own' and p.manager_id = public.my_member(p.org_id))));
$$;

alter table public.orgs enable row level security;
alter table public.org_members enable row level security;
alter table public.projects_v2 enable row level security;
alter table public.project_money enable row level security;

create policy "members read their agency" on public.orgs for select to authenticated using (public.my_member(id) is not null);
create policy "owners change their agency" on public.orgs for update to authenticated using (public.has_role(id, 'Owner')) with check (public.has_role(id, 'Owner'));
create policy "see my memberships" on public.org_members for select to authenticated using (user_id = (select auth.uid()) or public.my_member(org_id) is not null);
create policy "see projects you may open" on public.projects_v2 for select to authenticated using (public.can_open_project(id));
create policy "see amounts you may see" on public.project_money for select to authenticated using (public.can_see_money(project_id));
-- Projects and money are written only through save_project and the blocker functions below.

-- Saves a project. Checks the version so two people never overwrite each other without knowing.
create or replace function public.save_project(p_id uuid, p_org uuid, p_manager uuid, p_team uuid[], p_stage text, p_archived boolean,
  p_data jsonb, p_money jsonb, p_version int) returns int
language plpgsql security definer set search_path = '' as $$
declare cur public.projects_v2; me uuid := public.my_member(p_org); manage boolean; money boolean; v int;
begin
  if me is null then raise exception 'permission' using errcode = '42501'; end if;
  select * into cur from public.projects_v2 where id = p_id for update;
  if not found then
    if not (public.has_role(p_org, 'Admin') or (public.has_role(p_org, 'Project manager') and p_manager = me)) then
      raise exception 'permission' using errcode = '42501';
    end if;
    insert into public.projects_v2 (id, org_id, manager_id, team_ids, stage, archived, data) values (p_id, p_org, p_manager, p_team, p_stage, p_archived, p_data);
    insert into public.project_money (project_id, org_id, data) values (p_id, p_org, coalesce(p_money, '{"value":0,"milestones":{},"activity":[]}'));
    return 1;
  end if;
  if cur.org_id <> p_org or not public.can_open_project(p_id) then raise exception 'permission' using errcode = '42501'; end if;
  manage := public.can_manage_project(p_id);
  money := p_money is not null and public.can_see_money(p_id) and (manage or public.has_role(p_org, 'Finance'));
  if not manage and not money then raise exception 'permission' using errcode = '42501'; end if;
  if cur.version <> p_version then raise exception 'stale'; end if;
  if manage then
    -- Only Admins and the Owner hand a project to another manager.
    if p_manager <> cur.manager_id and not public.has_role(p_org, 'Admin') then raise exception 'permission' using errcode = '42501'; end if;
    update public.projects_v2 set manager_id = p_manager, team_ids = p_team, stage = p_stage, archived = p_archived, data = p_data,
      version = version + 1, updated_at = now() where id = p_id returning version into v;
  else
    -- Finance changes money only; the project keeps everything else, apart from which invoices are paid.
    update public.projects_v2 set data = jsonb_set(data, '{invoiced}', coalesce(p_data -> 'invoiced', '{}')), version = version + 1, updated_at = now()
      where id = p_id returning version into v;
  end if;
  if money then
    update public.project_money set data = p_money, updated_at = now() where project_id = p_id;
  end if;
  return v;
end $$;

create or replace function public.add_blocker(p_project uuid, p_blocker jsonb, p_log text, p_today date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_open_project(p_project) then raise exception 'permission' using errcode = '42501'; end if;
  update public.projects_v2 set data = jsonb_set(jsonb_set(data, '{blockers}', coalesce(data -> 'blockers', '[]') || jsonb_build_array(p_blocker)),
    '{activity}', jsonb_build_array(jsonb_build_object('on', p_today, 'text', left(p_log, 500))) || coalesce(data -> 'activity', '[]')),
    version = version + 1, updated_at = now() where id = p_project;
end $$;

create or replace function public.clear_blocker(p_project uuid, p_blocker jsonb, p_log text, p_today date) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.projects_v2; my_name text;
begin
  select * into p from public.projects_v2 where id = p_project;
  select name into my_name from public.org_members where id = public.my_member(p.org_id);
  if not (public.can_manage_project(p_project) or exists (select 1 from jsonb_array_elements(p.data -> 'blockers') b where b ->> 'id' = p_blocker ->> 'id' and b ->> 'owner' = my_name)) then
    raise exception 'permission' using errcode = '42501';
  end if;
  update public.projects_v2 set data = jsonb_set(jsonb_set(data, '{blockers}', (
      select coalesce(jsonb_agg(case when b ->> 'id' = p_blocker ->> 'id' then b || jsonb_build_object('clearedOn', p_today) else b end), '[]') from jsonb_array_elements(data -> 'blockers') b)),
    '{activity}', jsonb_build_array(jsonb_build_object('on', p_today, 'text', left(p_log, 500))) || coalesce(data -> 'activity', '[]')),
    version = version + 1, updated_at = now() where id = p_project;
end $$;

-- Members: only Owners and Admins change them, and only an Owner adds Owners or Admins or shows amounts to an Admin.
create or replace function public.can_grant(p_org uuid, p_roles text[], p_amounts text) returns boolean
language sql stable security definer set search_path = '' as $$
  -- has_role(org, 'Owner') is true only for Owners.
  select public.has_role(p_org, 'Owner')
    or (public.has_role(p_org, 'Admin') and not (p_roles && array['Owner','Admin']) and p_amounts <> 'all');
$$;

create or replace function public.update_member(p_id uuid, p_roles text[], p_amounts text, p_job_title text, p_status text, p_capacity int, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.org_members;
begin
  select * into m from public.org_members where id = p_id;
  if m.user_id = (select auth.uid()) and p_roles = m.roles and p_amounts = m.amounts and p_status = m.status then
    update public.org_members set name = p_name, job_title = p_job_title where id = p_id; -- people may change their own name and job title
    return;
  end if;
  if not (public.can_grant(m.org_id, m.roles, m.amounts) and public.can_grant(m.org_id, p_roles, p_amounts)) then
    raise exception 'permission' using errcode = '42501';
  end if;
  if 'Owner' = any(m.roles) and (not 'Owner' = any(p_roles) or p_status <> 'active')
     and (select count(*) from public.org_members where org_id = m.org_id and 'Owner' = any(roles) and status = 'active') < 2 then
    raise exception 'The agency needs at least one Owner.';
  end if;
  update public.org_members set roles = p_roles, amounts = p_amounts, job_title = p_job_title, status = p_status, capacity = p_capacity, name = p_name where id = p_id;
end $$;

create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  email text not null,
  roles text[] not null,
  amounts text not null default 'hidden',
  token text not null unique,
  created_by uuid references public.org_members(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked boolean not null default false
);
alter table public.invitations enable row level security;
create policy "admins see invitations" on public.invitations for select to authenticated using (public.has_role(org_id, 'Admin'));
create policy "admins create invitations" on public.invitations for insert to authenticated with check (public.can_grant(org_id, roles, amounts) and created_by = public.my_member(org_id));
create policy "admins change invitations" on public.invitations for update to authenticated using (public.can_grant(org_id, roles, amounts)) with check (public.can_grant(org_id, roles, amounts));

-- Joining with a link while already signed in, with the email the link was made for.
create or replace function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations; u auth.users; m uuid;
begin
  select * into i from public.invitations where token = p_token and not revoked and accepted_at is null and expires_at > now();
  if not found then raise exception 'This invitation link has expired or was already used.'; end if;
  select * into u from auth.users where id = (select auth.uid());
  if lower(u.email) <> lower(i.email) then raise exception 'This link was made for %. Sign in with that email.', i.email; end if;
  insert into public.org_members (org_id, user_id, name, email, roles, amounts)
    values (i.org_id, u.id, coalesce(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1)), u.email, i.roles, i.amounts)
    on conflict (org_id, user_id) do update set roles = excluded.roles, amounts = excluded.amounts, status = 'active'
    returning id into m;
  update public.invitations set accepted_at = now() where id = i.id;
  return m;
end $$;

-- Who works on what, and when.
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  member_id uuid not null references public.org_members(id) on delete cascade,
  project_id uuid not null references public.projects_v2(id) on delete cascade,
  role text not null,
  start_on date not null,
  end_on date not null check (end_on >= start_on),
  hours_per_week int not null check (hours_per_week between 1 and 80),
  status text not null default 'confirmed' check (status in ('requested','confirmed','declined')),
  requested_by uuid references public.org_members(id),
  note text
);
alter table public.bookings enable row level security;
create policy "members see bookings" on public.bookings for select to authenticated using (public.my_member(org_id) is not null);
create policy "planners book, managers request" on public.bookings for insert to authenticated with check (
  public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin')
  or (public.has_role(org_id, 'Project manager') and status = 'requested' and requested_by = public.my_member(org_id)));
create policy "planners change bookings" on public.bookings for update to authenticated using (
  public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (status = 'requested' and requested_by = public.my_member(org_id)))
  with check (public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (status = 'requested' and requested_by = public.my_member(org_id)));
create policy "planners remove bookings" on public.bookings for delete to authenticated using (
  public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (status = 'requested' and requested_by = public.my_member(org_id)));

create table if not exists public.time_off (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  member_id uuid not null references public.org_members(id) on delete cascade,
  start_on date not null,
  end_on date not null check (end_on >= start_on),
  kind text not null default 'Holiday',
  status text not null default 'requested' check (status in ('requested','approved','declined')),
  note text
);
alter table public.time_off enable row level security;
create policy "members see time off" on public.time_off for select to authenticated using (public.my_member(org_id) is not null);
create policy "ask for time off" on public.time_off for insert to authenticated with check (
  (member_id = public.my_member(org_id) and status = 'requested') or public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin'));
create policy "approve or change time off" on public.time_off for update to authenticated using (
  public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (member_id = public.my_member(org_id) and status = 'requested'))
  with check (public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (member_id = public.my_member(org_id) and status = 'requested'));
create policy "withdraw time off" on public.time_off for delete to authenticated using (
  public.has_role(org_id, 'Resource manager') or public.has_role(org_id, 'Admin') or (member_id = public.my_member(org_id) and status = 'requested'));

create table if not exists public.saved_views (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  member_id uuid not null references public.org_members(id) on delete cascade,
  name text not null,
  shared boolean not null default false,
  filters jsonb not null default '{}'
);
alter table public.saved_views enable row level security;
create policy "see own and shared views" on public.saved_views for select to authenticated using (member_id = public.my_member(org_id) or (shared and public.my_member(org_id) is not null));
create policy "write own views" on public.saved_views for all to authenticated using (member_id = public.my_member(org_id)) with check (member_id = public.my_member(org_id));

create table if not exists public.notices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs(id) on delete cascade,
  member_id uuid not null references public.org_members(id) on delete cascade,
  text text not null check (length(text) <= 500),
  link text not null default '/',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
create policy "read own notices" on public.notices for select to authenticated using (member_id = public.my_member(org_id));
create policy "tell colleagues" on public.notices for insert to authenticated with check (public.my_member(org_id) is not null and exists (select 1 from public.org_members m where m.id = member_id and m.org_id = notices.org_id));
create policy "mark own notices" on public.notices for update to authenticated using (member_id = public.my_member(org_id)) with check (member_id = public.my_member(org_id));
create policy "clear own notices" on public.notices for delete to authenticated using (member_id = public.my_member(org_id));

-- Project documents: private files, at most 10 MB, readable by people who may open the project.
insert into storage.buckets (id, name, public, file_size_limit) values ('documents', 'documents', false, 10485760) on conflict (id) do nothing;
create or replace function public.project_of_path(p_name text) returns uuid
language sql immutable set search_path = '' as $$
  select case when (storage.foldername(p_name))[2] ~ '^[0-9a-f-]{36}$' then ((storage.foldername(p_name))[2])::uuid end;
$$;
create policy "open project files" on storage.objects for select to authenticated using (bucket_id = 'documents' and public.can_open_project(public.project_of_path(name)));
create policy "add project files" on storage.objects for insert to authenticated with check (bucket_id = 'documents' and public.can_open_project(public.project_of_path(name)));
create policy "remove project files" on storage.objects for delete to authenticated using (bucket_id = 'documents' and public.can_manage_project(public.project_of_path(name)));

-- AI drafts now use the new members table.
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members where user_id = (select auth.uid()) and status = 'active' and 'Owner' = any(roles));
$$;
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.org_members where user_id = (select auth.uid()) and status = 'active');
$$;
create or replace function public.ai_take_draft(uid uuid) returns json
language plpgsql security definer set search_path = '' as $$
declare s public.ai_settings; used int; today date := (now() at time zone 'Asia/Dhaka')::date;
begin
  if not exists (select 1 from public.org_members where user_id = uid and status = 'active') then return json_build_object('status', 'not-member'); end if;
  select * into s from public.ai_settings where id = 1;
  if not s.enabled then return json_build_object('status', 'off'); end if;
  insert into public.ai_usage (user_id, day, drafts) values (uid, today, 0) on conflict do nothing;
  select drafts into used from public.ai_usage where user_id = uid and day = today for update;
  if used >= s.daily_cap then return json_build_object('status', 'cap', 'cap', s.daily_cap); end if;
  update public.ai_usage set drafts = drafts + 1 where user_id = uid and day = today;
  return json_build_object('status', 'ok', 'left', s.daily_cap - used - 1);
end $$;

revoke all on function public.my_member(uuid), public.has_role(uuid, text), public.my_amounts(uuid), public.can_open_project(uuid), public.can_manage_project(uuid),
  public.can_see_money(uuid), public.save_project(uuid, uuid, uuid, uuid[], text, boolean, jsonb, jsonb, int), public.add_blocker(uuid, jsonb, text, date),
  public.clear_blocker(uuid, jsonb, text, date), public.can_grant(uuid, text[], text), public.update_member(uuid, text[], text, text, text, int, text),
  public.accept_invitation(text) from public, anon;
grant execute on function public.my_member(uuid), public.has_role(uuid, text), public.my_amounts(uuid), public.can_open_project(uuid), public.can_manage_project(uuid),
  public.can_see_money(uuid), public.save_project(uuid, uuid, uuid, uuid[], text, boolean, jsonb, jsonb, int), public.add_blocker(uuid, jsonb, text, date),
  public.clear_blocker(uuid, jsonb, text, date), public.can_grant(uuid, text[], text), public.update_member(uuid, text[], text, text, text, int, text),
  public.accept_invitation(text) to authenticated;

-- Added after the security review: a blocker from someone who cannot edit the project is limited to the expected fields and size.
create or replace function public.add_blocker(p_project uuid, p_blocker jsonb, p_log text, p_today date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_open_project(p_project) then raise exception 'permission' using errcode = '42501'; end if;
  if length(p_blocker::text) > 2000 or jsonb_typeof(p_blocker) <> 'object' or not (p_blocker ?& array['id','what','owner','clearBy']) then
    raise exception 'This blocker is not valid.';
  end if;
  p_blocker := jsonb_strip_nulls(jsonb_build_object('id', p_blocker ->> 'id', 'what', left(p_blocker ->> 'what', 300), 'owner', left(p_blocker ->> 'owner', 120), 'clearBy', p_blocker ->> 'clearBy', 'holdsUp', left(p_blocker ->> 'holdsUp', 200)));
  update public.projects_v2 set data = jsonb_set(jsonb_set(data, '{blockers}', coalesce(data -> 'blockers', '[]') || jsonb_build_array(p_blocker)),
    '{activity}', jsonb_build_array(jsonb_build_object('on', p_today, 'text', left(p_log, 500))) || coalesce(data -> 'activity', '[]')),
    version = version + 1, updated_at = now() where id = p_project;
end $$;

-- The database linter warns that signed-in people can call the functions above. That is by design:
-- each checks permission itself, and the helpers (has_role, my_member, can_open_project, ...) only answer about the caller.
