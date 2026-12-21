-- =========================================================================
-- TUITIONDESK v3 — COMPLETE SUPABASE PRODUCTION SCHEMA (RLS + RPCs)
-- Region recommended: ap-south-1 (Mumbai)
-- Before running: Auth -> Providers -> Email -> turn OFF "Confirm email"
-- =========================================================================

-- Helper: extract 10-digit mobile number from internal Auth email (91XXXXXXXXXX@tuitiondesk.app)
create or replace function public.current_user_phone()
returns text
language sql
stable
as $$
  select regexp_replace(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), '^91', '');
$$;

-- 1. Institutions (tenant + license mirror)
create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid references auth.users(id) on delete cascade not null unique,
  name text not null,
  city text not null default '',
  upi_vpa text not null,
  owner_phone text not null,
  next_roll_seq integer not null default 101,
  license_active boolean not null default false,
  license_expires_at timestamptz,
  bound_device_id text,
  created_at timestamptz not null default now()
);

-- 2. Server-Only License Keys (ZERO client RLS policies!)
create table if not exists public.licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text not null unique,
  label text not null default 'Pro License',
  is_active boolean not null default true,
  expires_at timestamptz,
  bound_device_id text,
  assigned_institution_id uuid references public.institutions(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Trigger: toggling is_active in Supabase instantly locks/unlocks that coaching centre
create or replace function public.sync_license_to_institution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assigned_institution_id is not null then
    update public.institutions
    set license_active = new.is_active,
        license_expires_at = new.expires_at,
        bound_device_id = new.bound_device_id
    where id = new.assigned_institution_id;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_license on public.licenses;
create trigger trg_sync_license
after update on public.licenses
for each row execute function public.sync_license_to_institution();

-- 3. Students
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete cascade not null,
  roll_no text not null,
  name text not null,
  batch text not null,
  parent_name text not null default 'Parent',
  parent_phone text not null,
  fee_amount integer not null default 2500,
  due_date text not null default '05 Jan 2027',
  days_late integer not null default 0,
  fee_status text not null default 'pending' check (fee_status in ('pending', 'verification_pending', 'paid')),
  last_utr text default '',
  paid_at timestamptz,
  rank integer not null default 1,
  homework jsonb not null default '[]'::jsonb,
  test_scores jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (institution_id, roll_no)
);

-- 4. Daily Attendance History (Supports P=Present, A=Absent, L=Late, E=Excused)
create table if not exists public.daily_attendance (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete cascade not null,
  student_id uuid references public.students(id) on delete cascade not null,
  session_date date not null default current_date,
  parent_status text not null default 'Unconfirmed' check (parent_status in ('Attended', 'Absent', 'Not sure', 'Unconfirmed')),
  parent_reason text not null default '',
  parent_submitted_at timestamptz,
  teacher_status text not null default 'Unconfirmed' check (teacher_status in ('P', 'A', 'L', 'E', 'Unconfirmed')),
  teacher_note text not null default '',
  teacher_verified_at timestamptz,
  unique (student_id, session_date)
);

-- Upgrade helper if migrating from an older schema with old teacher_status values
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='daily_attendance' and column_name='teacher_status') then
    update public.daily_attendance set teacher_status = 'P' where teacher_status = 'Teacher Verified';
    update public.daily_attendance set teacher_status = 'A' where teacher_status = 'Reported Absent';
    update public.daily_attendance set teacher_status = 'Unconfirmed' where teacher_status = 'Conflict';
  end if;
exception when others then
  null;
end $$;

create index if not exists idx_attendance_inst_date on public.daily_attendance (institution_id, session_date);
create index if not exists idx_attendance_student_date on public.daily_attendance (student_id, session_date);
create index if not exists idx_students_parent_phone on public.students (parent_phone);

-- 5. Referral Enquiries
create table if not exists public.referrals (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete cascade not null,
  student_name text not null,
  class_name text not null,
  referred_by text not null,
  phone text not null,
  status text not null default 'New Lead',
  created_at timestamptz not null default now()
);

-- 6. Immutable Audit Logs (Append-only)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete cascade not null,
  student_id uuid references public.students(id) on delete set null,
  actor_name text not null,
  actor_role text not null check (actor_role in ('owner', 'parent', 'system')),
  action text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);

-- Enable Row Level Security everywhere
alter table public.institutions enable row level security;
alter table public.licenses enable row level security;
alter table public.students enable row level security;
alter table public.daily_attendance enable row level security;
alter table public.referrals enable row level security;
alter table public.audit_logs enable row level security;

-- Drop & re-create policies safely so re-running never fails
drop policy if exists "Owner reads own institution" on public.institutions;
create policy "Owner reads own institution" on public.institutions
  for select using (owner_user_id = (select auth.uid()));

drop policy if exists "Parent reads linked institution info" on public.institutions;
create policy "Parent reads linked institution info" on public.institutions
  for select using (
    exists (
      select 1 from public.students s
      where s.institution_id = institutions.id
        and s.parent_phone = public.current_user_phone()
    )
  );

drop policy if exists "Owner reads own active students" on public.students;
create policy "Owner reads own active students" on public.students
  for select using (
    exists (
      select 1 from public.institutions i
      where i.id = students.institution_id
        and i.owner_user_id = (select auth.uid())
        and i.license_active = true
        and (i.license_expires_at is null or i.license_expires_at > now())
    )
  );

drop policy if exists "Parent reads own children only" on public.students;
create policy "Parent reads own children only" on public.students
  for select using (parent_phone = public.current_user_phone());

drop policy if exists "Owner reads own attendance" on public.daily_attendance;
create policy "Owner reads own attendance" on public.daily_attendance
  for select using (
    exists (
      select 1 from public.institutions i
      where i.id = daily_attendance.institution_id
        and i.owner_user_id = (select auth.uid())
        and i.license_active = true
        and (i.license_expires_at is null or i.license_expires_at > now())
    )
  );

drop policy if exists "Parent reads own child attendance" on public.daily_attendance;
create policy "Parent reads own child attendance" on public.daily_attendance
  for select using (
    exists (
      select 1 from public.students s
      where s.id = daily_attendance.student_id
        and s.parent_phone = public.current_user_phone()
    )
  );

drop policy if exists "Owner manages own referrals" on public.referrals;
create policy "Owner manages own referrals" on public.referrals
  for all using (
    exists (
      select 1 from public.institutions i
      where i.id = referrals.institution_id
        and i.owner_user_id = (select auth.uid())
        and i.license_active = true
        and (i.license_expires_at is null or i.license_expires_at > now())
    )
  );

drop policy if exists "Owner reads own audit logs" on public.audit_logs;
create policy "Owner reads own audit logs" on public.audit_logs
  for select using (
    exists (
      select 1 from public.institutions i
      where i.id = audit_logs.institution_id
        and i.owner_user_id = (select auth.uid())
    )
  );

-- ================= SECURITY DEFINER RPC FUNCTIONS =================

-- A. Activate License (1-Device Binding + Server Expiry Check)
create or replace function public.activate_institution_license(
  p_license_key text,
  p_device_id text,
  p_inst_name text,
  p_city text,
  p_upi_vpa text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_phone text := public.current_user_phone();
  v_lic record;
  v_inst_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;

  select * into v_lic
  from public.licenses
  where upper(license_key) = upper(trim(p_license_key))
    and is_active = true
    and (expires_at is null or expires_at > now())
  for update;

  if not found then
    raise exception 'Invalid, inactive, or expired license key';
  end if;

  if v_lic.bound_device_id is not null and v_lic.bound_device_id <> p_device_id then
    raise exception 'This license key is already activated on another phone';
  end if;

  select id into v_inst_id from public.institutions where owner_user_id = v_uid;

  if v_inst_id is null then
    insert into public.institutions (owner_user_id, name, city, upi_vpa, owner_phone, license_active, license_expires_at, bound_device_id)
    values (v_uid, trim(p_inst_name), trim(coalesce(p_city, '')), trim(p_upi_vpa), v_phone, true, v_lic.expires_at, p_device_id)
    returning id into v_inst_id;
  else
    update public.institutions
    set name = coalesce(nullif(trim(p_inst_name), ''), name),
        city = coalesce(nullif(trim(p_city), ''), city),
        upi_vpa = coalesce(nullif(trim(p_upi_vpa), ''), upi_vpa),
        license_active = true,
        license_expires_at = v_lic.expires_at,
        bound_device_id = p_device_id
    where id = v_inst_id;
  end if;

  update public.licenses
  set bound_device_id = p_device_id,
      assigned_institution_id = v_inst_id
  where id = v_lic.id;

  return v_inst_id;
end;
$$;

-- B. Update Academy Profile
create or replace function public.update_institution_profile(
  p_name text,
  p_city text,
  p_upi_vpa text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.institutions
  set name = trim(p_name),
      city = trim(coalesce(p_city, '')),
      upi_vpa = trim(p_upi_vpa)
  where owner_user_id = auth.uid()
    and license_active = true;
end;
$$;

-- C. Enroll Student with Atomic Sequential Roll Number
create or replace function public.enroll_student(
  p_name text,
  p_batch text,
  p_parent_name text,
  p_parent_phone text,
  p_fee_amount integer,
  p_due_date text default '05 Jan 2027'
)
returns public.students
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst public.institutions;
  v_roll text;
  v_student public.students;
begin
  select * into v_inst
  from public.institutions
  where owner_user_id = auth.uid()
    and license_active = true
    and (license_expires_at is null or license_expires_at > now())
  for update;

  if not found then raise exception 'Active institution license required'; end if;

  v_roll := 'TD-' || to_char(now(), 'YYYY') || '-' || v_inst.next_roll_seq;
  update public.institutions set next_roll_seq = next_roll_seq + 1 where id = v_inst.id;

  insert into public.students (institution_id, roll_no, name, batch, parent_name, parent_phone, fee_amount, due_date)
  values (
    v_inst.id, v_roll, trim(p_name), trim(p_batch),
    coalesce(nullif(trim(p_parent_name), ''), 'Parent'),
    right(regexp_replace(p_parent_phone, '\D', '', 'g'), 10),
    greatest(coalesce(p_fee_amount, 0), 0),
    coalesce(nullif(trim(p_due_date), ''), '05 Jan 2027')
  )
  returning * into v_student;

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (v_inst.id, v_student.id, v_inst.name, 'owner', 'Student Enrolled', '[' || v_roll || '] ' || v_student.name);

  return v_student;
end;
$$;

-- D. Parent-Confirmed Attendance (15-min edit window + child ownership check)
create or replace function public.submit_parent_attendance(
  p_student_id uuid,
  p_session_date date,
  p_status text,
  p_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
  v_existing public.daily_attendance;
begin
  if p_status not in ('Attended', 'Absent', 'Not sure') then
    raise exception 'Invalid parent confirmation status';
  end if;

  select * into v_student
  from public.students
  where id = p_student_id
    and parent_phone = public.current_user_phone();

  if not found then raise exception 'Unauthorized: child not linked to your number'; end if;

  select * into v_existing
  from public.daily_attendance
  where student_id = p_student_id and session_date = p_session_date;

  if found and v_existing.parent_submitted_at is not null and (now() - v_existing.parent_submitted_at) > interval '15 minutes' then
    raise exception '15-minute correction window expired. Contact your teacher.';
  end if;

  insert into public.daily_attendance (institution_id, student_id, session_date, parent_status, parent_reason, parent_submitted_at, teacher_status)
  values (
    v_student.institution_id,
    v_student.id,
    p_session_date,
    p_status,
    coalesce(trim(p_reason), ''),
    now(),
    case when p_status = 'Absent' then 'A' else 'Unconfirmed' end
  )
  on conflict (student_id, session_date) do update
  set parent_status = excluded.parent_status,
      parent_reason = excluded.parent_reason,
      parent_submitted_at = coalesce(public.daily_attendance.parent_submitted_at, now());

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (
    v_student.institution_id, v_student.id,
    v_student.parent_name || ' (Parent)', 'parent',
    'Parent: ' || p_status,
    '[' || v_student.roll_no || '] ' || p_session_date::text || case when coalesce(trim(p_reason), '') <> '' then ' - ' || trim(p_reason) else '' end
  );
end;
$$;

-- E. Teacher Mark Attendance (P / A / L / E + optional note)
create or replace function public.owner_mark_attendance(
  p_student_id uuid,
  p_session_date date,
  p_teacher_status text,
  p_teacher_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
begin
  if p_teacher_status not in ('P', 'A', 'L', 'E', 'Unconfirmed') then
    raise exception 'Invalid status. Use P, A, L, or E.';
  end if;

  select s.* into v_student
  from public.students s
  join public.institutions i on i.id = s.institution_id
  where s.id = p_student_id
    and i.owner_user_id = auth.uid()
    and i.license_active = true
    and (i.license_expires_at is null or i.license_expires_at > now());

  if not found then raise exception 'Unauthorized or inactive license'; end if;

  insert into public.daily_attendance (institution_id, student_id, session_date, teacher_status, teacher_note, teacher_verified_at)
  values (v_student.institution_id, v_student.id, p_session_date, p_teacher_status, coalesce(trim(p_teacher_note), ''), now())
  on conflict (student_id, session_date) do update
  set teacher_status = excluded.teacher_status,
      teacher_note = case when coalesce(trim(excluded.teacher_note), '') <> '' then trim(excluded.teacher_note) else public.daily_attendance.teacher_note end,
      teacher_verified_at = now();

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (v_student.institution_id, v_student.id, 'Teacher / Owner', 'owner', 'Marked ' || p_teacher_status, '[' || v_student.roll_no || '] ' || p_session_date::text);
end;
$$;

-- F. Bulk Mark Unmarked Students Present (leaves parent-reported Absent & conflicts untouched!)
create or replace function public.owner_bulk_mark_present(
  p_batch text,
  p_session_date date
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inst public.institutions;
  v_count integer := 0;
  v_stu record;
begin
  select * into v_inst
  from public.institutions
  where owner_user_id = auth.uid()
    and license_active = true
    and (license_expires_at is null or license_expires_at > now());

  if not found then raise exception 'Unauthorized or inactive license'; end if;

  for v_stu in
    select s.id
    from public.students s
    left join public.daily_attendance da
      on da.student_id = s.id and da.session_date = p_session_date
    where s.institution_id = v_inst.id
      and (p_batch = 'All' or s.batch = p_batch)
      and (da.id is null or (da.teacher_status = 'Unconfirmed' and da.parent_status not in ('Absent', 'Not sure')))
  loop
    insert into public.daily_attendance (institution_id, student_id, session_date, teacher_status, teacher_verified_at)
    values (v_inst.id, v_stu.id, p_session_date, 'P', now())
    on conflict (student_id, session_date) do update
    set teacher_status = 'P',
        teacher_verified_at = now();
    v_count := v_count + 1;
  end loop;

  insert into public.audit_logs (institution_id, actor_name, actor_role, action, details)
  values (v_inst.id, 'Teacher / Owner', 'owner', 'Bulk Marked Present', p_batch || ' (' || p_session_date::text || ') - ' || v_count || ' students');

  return v_count;
end;
$$;

-- G. Add Weekly Test Score to Student
create or replace function public.owner_add_test_score(
  p_student_id uuid,
  p_test text,
  p_topic text,
  p_score integer,
  p_max integer default 100
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
  v_entry jsonb;
begin
  select s.* into v_student
  from public.students s
  join public.institutions i on i.id = s.institution_id
  where s.id = p_student_id
    and i.owner_user_id = auth.uid()
    and i.license_active = true;

  if not found then raise exception 'Unauthorized'; end if;

  v_entry := jsonb_build_object(
    'test', trim(p_test),
    'topic', trim(coalesce(p_topic, 'Test')),
    'score', greatest(0, least(p_score, greatest(p_max, 1))),
    'max', greatest(p_max, 1)
  );

  update public.students
  set test_scores = coalesce(test_scores, '[]'::jsonb) || jsonb_build_array(v_entry)
  where id = v_student.id;

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (v_student.institution_id, v_student.id, 'Teacher / Owner', 'owner', 'Added Test Score', '[' || v_student.roll_no || '] ' || p_test || ': ' || p_score || '/' || p_max);
end;
$$;

-- H. Update Student Homework List (Owner)
create or replace function public.owner_update_homework(
  p_student_id uuid,
  p_homework jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
begin
  select s.* into v_student
  from public.students s
  join public.institutions i on i.id = s.institution_id
  where s.id = p_student_id
    and i.owner_user_id = auth.uid()
    and i.license_active = true;

  if not found then raise exception 'Unauthorized'; end if;

  update public.students set homework = coalesce(p_homework, '[]'::jsonb) where id = v_student.id;
end;
$$;

-- I. Toggle Homework Item (Parent)
create or replace function public.parent_toggle_homework(
  p_student_id uuid,
  p_hw_id bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
  v_updated jsonb;
begin
  select * into v_student
  from public.students
  where id = p_student_id
    and parent_phone = public.current_user_phone();

  if not found then raise exception 'Unauthorized'; end if;

  select coalesce(jsonb_agg(
    case when (elem ->> 'id')::bigint = p_hw_id
         then jsonb_set(elem, '{done}', to_jsonb(not coalesce((elem ->> 'done')::boolean, false)))
         else elem end
  ), '[]'::jsonb)
  into v_updated
  from jsonb_array_elements(coalesce(v_student.homework, '[]'::jsonb)) elem;

  update public.students set homework = v_updated where id = v_student.id;
end;
$$;

-- J. Parent Submits UPI UTR (Never marks Paid directly!)
create or replace function public.submit_fee_utr(
  p_student_id uuid,
  p_utr text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
  v_clean_utr text := upper(regexp_replace(coalesce(p_utr, ''), '\s+', '', 'g'));
begin
  if length(v_clean_utr) < 8 then
    raise exception 'Enter a valid UPI UTR / Reference number (minimum 8 chars)';
  end if;

  select * into v_student
  from public.students
  where id = p_student_id
    and parent_phone = public.current_user_phone();

  if not found then raise exception 'Unauthorized'; end if;

  update public.students
  set fee_status = 'verification_pending',
      last_utr = v_clean_utr
  where id = v_student.id;

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (v_student.institution_id, v_student.id, v_student.parent_name || ' (Parent)', 'parent', 'UPI UTR Submitted', '[' || v_student.roll_no || '] UTR: ' || v_clean_utr);
end;
$$;

-- K. Owner Verifies or Rejects Fee Payment
create or replace function public.owner_verify_payment(
  p_student_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students;
begin
  select s.* into v_student
  from public.students s
  join public.institutions i on i.id = s.institution_id
  where s.id = p_student_id
    and i.owner_user_id = auth.uid()
    and i.license_active = true
    and (i.license_expires_at is null or i.license_expires_at > now());

  if not found then raise exception 'Unauthorized or inactive license'; end if;

  update public.students
  set fee_status = case when p_approve then 'paid' else 'pending' end,
      days_late = case when p_approve then 0 else days_late end,
      paid_at = case when p_approve then now() else null end
  where id = v_student.id;

  insert into public.audit_logs (institution_id, student_id, actor_name, actor_role, action, details)
  values (
    v_student.institution_id, v_student.id, 'Teacher / Owner', 'owner',
    case when p_approve then 'Fee Verified Paid' else 'UTR Rejected' end,
    '[' || v_student.roll_no || '] ' || v_student.name || case when coalesce(v_student.last_utr, '') <> '' then ' (UTR: ' || v_student.last_utr || ')' else '' end
  );
end;
$$;

-- L. Play Store Mandatory In-App Account Deletion
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

-- Starter test license key (insert additional client keys anytime in Table Editor -> licenses)
insert into public.licenses (license_key, label, is_active)
values ('TD-FOUNDER-2026', 'Founder Test License', true)
on conflict (license_key) do nothing;
