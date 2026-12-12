-- HotRead database and storage setup
--
-- How to use: open your Supabase project, go to SQL Editor, paste this whole
-- file, and click Run. It is safe to run more than once.
--
-- Who can do what:
--   * Approved faculty can upload cases and change or delete their own.
--   * PRIVATE cases can be seen only by the person who uploaded them.
--   * PUBLIC cases can be seen by anyone who opens the app, without an account.
--
-- "Row level security" means the database checks these rules on every request.
-- A table with it turned on allows nothing unless a policy below says so.


-- 1. Approved faculty ---------------------------------------------------------
-- The app can read this list but can never change it. You add people yourself
-- in the SQL Editor (see "Approve a faculty member" in the README).

create table if not exists public.faculty (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.faculty enable row level security;

drop policy if exists "See whether you are approved" on public.faculty;
create policy "See whether you are approved" on public.faculty
  for select to authenticated
  using (user_id = (select auth.uid()));


-- 2. Studies: the case list ---------------------------------------------------

create table if not exists public.studies (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  description text not null default '',
  url_params text not null,
  visibility text not null default 'PRIVATE' check (visibility in ('PUBLIC', 'PRIVATE')),
  created_at timestamptz not null default now(),
  last_accessed timestamptz
);
alter table public.studies enable row level security;

drop policy if exists "See public cases and your own" on public.studies;
create policy "See public cases and your own" on public.studies
  for select to authenticated
  using (visibility = 'PUBLIC' or owner = (select auth.uid()));

drop policy if exists "Faculty add their own cases" on public.studies;
create policy "Faculty add their own cases" on public.studies
  for insert to authenticated
  with check (
    owner = (select auth.uid())
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "Faculty edit their own cases" on public.studies;
create policy "Faculty edit their own cases" on public.studies
  for update to authenticated
  using (owner = (select auth.uid()))
  with check (
    owner = (select auth.uid())
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "Delete your own cases" on public.studies;
create policy "Delete your own cases" on public.studies
  for delete to authenticated
  using (owner = (select auth.uid()));


-- 3. DICOM series: display details for each upload ----------------------------

create table if not exists public.dicom_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text,
  folder_name text not null,
  prefix text,
  suffix text,
  start_slice integer,
  end_slice integer,
  window_width double precision,
  window_center double precision,
  metadata jsonb,
  created_at timestamptz not null default now()
);
alter table public.dicom_series enable row level security;

drop policy if exists "See your own series" on public.dicom_series;
create policy "See your own series" on public.dicom_series
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Faculty add their own series" on public.dicom_series;
create policy "Faculty add their own series" on public.dicom_series
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "Delete your own series" on public.dicom_series;
create policy "Delete your own series" on public.dicom_series
  for delete to authenticated
  using (user_id = (select auth.uid()));


-- 4. Viewbox: shared viewing links --------------------------------------------
-- Sharing a link does not unlock a PRIVATE case. The images still follow the
-- storage rules in section 6.

create table if not exists public.viewbox (
  session_id uuid primary key default gen_random_uuid(),
  "user" uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  url_params text not null,
  visibility text not null default 'PUBLIC' check (visibility in ('PUBLIC', 'AUTHENTICATED')),
  mode text not null default 'TEAM' check (mode in ('TEAM', 'PRESENTATION')),
  chat_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.viewbox enable row level security;

drop policy if exists "Open shared sessions" on public.viewbox;
create policy "Open shared sessions" on public.viewbox
  for select to authenticated
  using (
    visibility = 'PUBLIC'
    or "user" = (select auth.uid())
    -- AUTHENTICATED sessions need a real account, not an anonymous visit.
    or coalesce((select (auth.jwt() ->> 'is_anonymous')::boolean), true) = false
  );

drop policy if exists "Faculty start their own session" on public.viewbox;
create policy "Faculty start their own session" on public.viewbox
  for insert to authenticated
  with check (
    "user" = (select auth.uid())
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "Faculty edit their own session" on public.viewbox;
create policy "Faculty edit their own session" on public.viewbox
  for update to authenticated
  using ("user" = (select auth.uid()))
  with check (
    "user" = (select auth.uid())
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "End your own session" on public.viewbox;
create policy "End your own session" on public.viewbox
  for delete to authenticated
  using ("user" = (select auth.uid()));

-- Tell open viewers right away when a shared session changes or ends.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'viewbox'
  ) then
    alter publication supabase_realtime add table public.viewbox;
  end if;
end $$;


-- 5. Let the app reach the tables ---------------------------------------------
-- "authenticated" covers real accounts and anonymous visitors. The policies
-- above decide which rows each of them gets.

revoke all on public.faculty, public.studies, public.dicom_series, public.viewbox
  from anon, authenticated;
grant select on public.faculty to authenticated;
grant select, insert, update, delete on public.studies, public.viewbox to authenticated;
grant select, insert, delete on public.dicom_series to authenticated;


-- 6. Storage: the image files -------------------------------------------------
-- Creates the private "cases" bucket, or corrects its settings if it exists.
-- Files can be up to 50 MB each and must be DICOM.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cases', 'cases', false, 52428800, array['application/dicom'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- A file can be seen by its uploader, or by anyone once that same uploader has
-- a PUBLIC case that uses its folder.
drop policy if exists "HotRead see case files" on storage.objects;
create policy "HotRead see case files" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'cases'
    and (
      owner_id = (select auth.uid())::text
      or exists (
        select 1 from public.studies s
        where s.visibility = 'PUBLIC'
          and s.owner::text = storage.objects.owner_id
          and position((storage.foldername(storage.objects.name))[1] in s.url_params) > 0
      )
    )
  );

-- The strict folder name matters. It stops a short name like "a" from matching
-- every public case in the rule above.
drop policy if exists "HotRead faculty upload case files" on storage.objects;
create policy "HotRead faculty upload case files" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'cases'
    and name ~ '^upload_[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9]+\.dcm$'
    and exists (select 1 from public.faculty f where f.user_id = (select auth.uid()))
  );

drop policy if exists "HotRead delete your own case files" on storage.objects;
create policy "HotRead delete your own case files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'cases' and owner_id = (select auth.uid())::text);
