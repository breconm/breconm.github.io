-- ============================================================
-- Supabase setup for Brecon's portfolio: blog posts, post comments,
-- the Kind words wall (notes show only after you approve them),
-- and projects that aren't on GitHub.
-- Run it in Supabase > SQL Editor > New query > Run.
-- Safe to run again: it never deletes your data.
-- ============================================================

create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null,
  tags text[] default '{}',
  created_at timestamptz default now()
);

create table if not exists post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references posts(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  message text not null check (char_length(message) between 1 and 600),
  created_at timestamptz default now()
);

create table if not exists wall_notes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  relation text default 'Visitor' check (char_length(relation) <= 30),
  message text not null check (char_length(message) between 1 and 500),
  approved boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 80),
  description text not null check (char_length(description) between 1 and 400),
  status text default '' check (char_length(status) <= 30),
  stack text default '' check (char_length(stack) <= 60),
  url text default '' check (url = '' or url ~* '^https?://'),
  color text default 'blue' check (color in ('blue','teal','orange','purple','green','coral','charcoal')),
  sort_order int default 10,
  created_at timestamptz default now()
);

-- Row Level Security: the rules that keep strangers from editing your data
alter table posts enable row level security;
alter table post_comments enable row level security;
alter table wall_notes enable row level security;
alter table projects enable row level security;

-- Posts: everyone reads, only you (logged in on admin.html) write or delete
drop policy if exists "anyone reads posts" on posts;
create policy "anyone reads posts" on posts for select using (true);
drop policy if exists "owner manages posts" on posts;
create policy "owner manages posts" on posts for all to authenticated using (true) with check (true);

-- Comments: everyone reads and can add one; only you delete
drop policy if exists "anyone reads comments" on post_comments;
create policy "anyone reads comments" on post_comments for select using (true);
drop policy if exists "anyone adds a comment" on post_comments;
create policy "anyone adds a comment" on post_comments for insert to anon, authenticated with check (true);
drop policy if exists "owner deletes comments" on post_comments;
create policy "owner deletes comments" on post_comments for delete to authenticated using (true);

-- Wall notes: visitors can add one, but it stays hidden until you approve it
drop policy if exists "anyone reads approved notes" on wall_notes;
create policy "anyone reads approved notes" on wall_notes for select using (approved or auth.role() = 'authenticated');
drop policy if exists "anyone leaves a note" on wall_notes;
create policy "anyone leaves a note" on wall_notes for insert to anon, authenticated with check (approved = false);
drop policy if exists "owner moderates notes" on wall_notes;
create policy "owner moderates notes" on wall_notes for update to authenticated using (true) with check (true);
drop policy if exists "owner deletes notes" on wall_notes;
create policy "owner deletes notes" on wall_notes for delete to authenticated using (true);

-- Projects: everyone reads, only you add, edit or delete
drop policy if exists "anyone reads projects" on projects;
create policy "anyone reads projects" on projects for select using (true);
drop policy if exists "owner manages projects" on projects;
create policy "owner manages projects" on projects for all to authenticated using (true) with check (true);

-- Starter projects (added only when the projects table is empty)
insert into projects (title, description, status, stack, color, sort_order)
select * from (values
  ('Honors in Action', 'Leading Phi Theta Kappa''s research into how time scarcity affects students'' use of green spaces and their mental health, from research question to campus event.', 'Research', 'Team research', 'green', 10),
  ('Transfer Tracker', 'A Python tracker for transfer applications to eight Michigan Information Science programs. Next: saving to file, per-school checklists and export.', 'Python', 'Python', 'purple', 20),
  ('Home Lab', 'Turning an old laptop into a home lab to practice the systems and security skills I''m learning in class.', 'In progress', 'Hardware · security', 'charcoal', 30)
) as v(title, description, status, stack, color, sort_order)
where not exists (select 1 from projects);

-- IMPORTANT after running this: Authentication > Sign In / Providers >
-- turn OFF "Allow new users to sign up", so you are the only account that can log in.
