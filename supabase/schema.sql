-- ============================================================
-- Trang Sensei — Supabase PostgreSQL Schema & RLS Policies
-- Chạy script này trong Supabase SQL Editor trước khi sử dụng.
-- ============================================================

-- 1. Bảng profiles (liên kết 1-1 với auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  role text not null default 'student' check (role in ('teacher', 'student')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Bảng flashcard_sets
create table if not exists public.flashcard_sets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  level text not null default 'N5',
  description text default '',
  cards jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 3. Bảng questions (Ngân hàng câu hỏi JLPT - chỉ Giáo viên truy cập)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  skill text not null check (skill in ('vocab', 'grammar', 'reading', 'listening')),
  question_type text not null,
  lesson_tag text default '',
  passage text default '',
  content text not null,
  options jsonb not null default '[]'::jsonb,
  correct_index integer not null check (correct_index between 0 and 3),
  explanation text default '',
  created_at timestamptz not null default now()
);

-- 4. Bảng exams (lưu snapshot câu hỏi vào cột questions jsonb)
create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  level text not null default 'N5',
  duration_minutes integer not null default 15,
  questions jsonb not null default '[]'::jsonb,
  question_ids jsonb not null default '[]'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. Bảng submissions (lưu kết quả làm Flashcard và Đề thi)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.profiles(id) on delete set null,
  student_name text not null default '',
  item_type text not null check (item_type in ('flashcard', 'exam')),
  item_id text not null,
  item_title text not null,
  mode text not null default '',
  score integer,
  correct_count integer not null default 0,
  total integer not null default 0,
  duration_seconds integer not null default 0,
  wrong_items jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now()
);

-- Helper kiểm tra quyền giáo viên (tránh đệ quy RLS)
create or replace function public.is_teacher()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'teacher' and is_active = true
  );
$$;

-- Bật Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.flashcard_sets enable row level security;
alter table public.questions enable row level security;
alter table public.exams enable row level security;
alter table public.submissions enable row level security;

-- Policies cho questions (chỉ giáo viên quản lý kho câu hỏi)
create policy "Only teachers can manage questions"
  on public.questions for all
  using (public.is_teacher())
  with check (public.is_teacher());

-- Policies cho profiles
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_teacher());

create policy "Teachers can update profiles"
  on public.profiles for update
  using (public.is_teacher());

-- Policies cho flashcard_sets
create policy "Authenticated active users can view flashcard sets"
  on public.flashcard_sets for select
  using (auth.role() = 'authenticated');

create policy "Teachers can insert flashcard sets"
  on public.flashcard_sets for insert
  with check (public.is_teacher());

create policy "Teachers can update flashcard sets"
  on public.flashcard_sets for update
  using (public.is_teacher());

create policy "Teachers can delete flashcard sets"
  on public.flashcard_sets for delete
  using (public.is_teacher());

-- Policies cho exams
create policy "Authenticated active users can view exams"
  on public.exams for select
  using (auth.role() = 'authenticated');

create policy "Teachers can insert exams"
  on public.exams for insert
  with check (public.is_teacher());

create policy "Teachers can update exams"
  on public.exams for update
  using (public.is_teacher());

create policy "Teachers can delete exams"
  on public.exams for delete
  using (public.is_teacher());

-- Policies cho submissions
create policy "Students view own submissions, teachers view all"
  on public.submissions for select
  using (student_id = auth.uid() or public.is_teacher());

create policy "Authenticated users can insert own submissions"
  on public.submissions for insert
  with check (student_id = auth.uid() or public.is_teacher());
