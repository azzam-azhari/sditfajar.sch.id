-- ==============================================================================
-- 067 - KAHOOT! LIVE INTERACTIVE CLASSROOM QUIZ (ALAT PEMBELAJARAN)
--
-- Tabel:
--   1. public.kahoot_quizzes  : bank kuis milik guru/admin (soal & kunci jawaban)
--   2. public.kahoot_sessions : sesi permainan live (PIN 6 digit, fase, snapshot soal)
--   3. public.kahoot_players  : peserta siswa yang bergabung (token acak per sesi)
--   4. public.kahoot_answers  : jawaban siswa & skor terhitung di server
--
-- Keamanan:
-- - Seluruh tabel mengaktifkan RLS.
-- - Akses langsung anon dicabut penuh; siswa bermain melalui Route Handler
--   /api/kahoot/* yang ter-rate-limit dan memverifikasi player_token sehingga
--   correct_index tidak pernah dikirim ke perangkat siswa sebelum fase reveal.
-- - Policy authenticated memakai (select auth.uid()) + public.is_active_user()
--   dengan satu policy permisif per aksi (tanpa multiple_permissive_policies).
-- - Aman dijalankan ulang (idempotent).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. BANK KUIS (kahoot_quizzes)
-- ------------------------------------------------------------------------------
create table if not exists public.kahoot_quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 140),
  description text check (description is null or char_length(btrim(description)) <= 400),
  subject_name text check (subject_name is null or char_length(btrim(subject_name)) <= 80),
  target_grade text check (target_grade is null or char_length(btrim(target_grade)) <= 40),
  questions jsonb not null check (
    jsonb_typeof(questions) = 'array'
    and jsonb_array_length(questions) between 1 and 50
  ),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_kahoot_quizzes_created_by
  on public.kahoot_quizzes (created_by);

drop trigger if exists set_kahoot_quizzes_updated_at on public.kahoot_quizzes;
create trigger set_kahoot_quizzes_updated_at
  before update on public.kahoot_quizzes
  for each row execute function public.handle_updated_at();

alter table public.kahoot_quizzes enable row level security;
revoke all on table public.kahoot_quizzes from anon;
grant select, insert, update, delete on table public.kahoot_quizzes to authenticated;

drop policy if exists kahoot_quizzes_select on public.kahoot_quizzes;
create policy kahoot_quizzes_select on public.kahoot_quizzes
  for select to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or created_by = (select auth.uid())
    )
  );

drop policy if exists kahoot_quizzes_insert on public.kahoot_quizzes;
create policy kahoot_quizzes_insert on public.kahoot_quizzes
  for insert to authenticated
  with check (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or public.current_user_role() = 'guru'
    )
    and created_by = (select auth.uid())
  );

drop policy if exists kahoot_quizzes_update on public.kahoot_quizzes;
create policy kahoot_quizzes_update on public.kahoot_quizzes
  for update to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or created_by = (select auth.uid())
    )
  )
  with check (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or created_by = (select auth.uid())
    )
  );

drop policy if exists kahoot_quizzes_delete on public.kahoot_quizzes;
create policy kahoot_quizzes_delete on public.kahoot_quizzes
  for delete to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or created_by = (select auth.uid())
    )
  );

-- ------------------------------------------------------------------------------
-- 2. SESI PERMAINAN LIVE (kahoot_sessions)
-- ------------------------------------------------------------------------------
create table if not exists public.kahoot_sessions (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid references public.kahoot_quizzes(id) on delete set null,
  host_profile_id uuid references public.profiles(id) on delete set null,
  classroom_id uuid references public.classrooms(id) on delete set null,
  game_pin text not null check (game_pin ~ '^[0-9]{6}$'),
  title text not null check (char_length(btrim(title)) between 2 and 140),
  questions_snapshot jsonb not null check (
    jsonb_typeof(questions_snapshot) = 'array'
    and jsonb_array_length(questions_snapshot) between 1 and 50
  ),
  join_mode text not null default 'free_name' check (join_mode in ('free_name', 'classroom_pick')),
  phase text not null default 'lobby' check (
    phase in ('lobby', 'countdown', 'question', 'reveal', 'leaderboard', 'podium', 'ended')
  ),
  current_question_index integer not null default 0 check (current_question_index >= 0),
  phase_started_at timestamptz not null default now(),
  question_ends_at timestamptz,
  is_locked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_kahoot_sessions_quiz_id
  on public.kahoot_sessions (quiz_id);
create index if not exists idx_kahoot_sessions_host_profile_id
  on public.kahoot_sessions (host_profile_id);
create index if not exists idx_kahoot_sessions_classroom_id
  on public.kahoot_sessions (classroom_id);
create unique index if not exists uidx_kahoot_sessions_active_pin
  on public.kahoot_sessions (game_pin)
  where phase <> 'ended';

drop trigger if exists set_kahoot_sessions_updated_at on public.kahoot_sessions;
create trigger set_kahoot_sessions_updated_at
  before update on public.kahoot_sessions
  for each row execute function public.handle_updated_at();

alter table public.kahoot_sessions enable row level security;
revoke all on table public.kahoot_sessions from anon;
grant select, insert, update, delete on table public.kahoot_sessions to authenticated;

drop policy if exists kahoot_sessions_select on public.kahoot_sessions;
create policy kahoot_sessions_select on public.kahoot_sessions
  for select to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or host_profile_id = (select auth.uid())
    )
  );

drop policy if exists kahoot_sessions_insert on public.kahoot_sessions;
create policy kahoot_sessions_insert on public.kahoot_sessions
  for insert to authenticated
  with check (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or public.current_user_role() = 'guru'
    )
    and host_profile_id = (select auth.uid())
  );

drop policy if exists kahoot_sessions_update on public.kahoot_sessions;
create policy kahoot_sessions_update on public.kahoot_sessions
  for update to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or host_profile_id = (select auth.uid())
    )
  )
  with check (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or host_profile_id = (select auth.uid())
    )
  );

drop policy if exists kahoot_sessions_delete on public.kahoot_sessions;
create policy kahoot_sessions_delete on public.kahoot_sessions
  for delete to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or host_profile_id = (select auth.uid())
    )
  );

-- ------------------------------------------------------------------------------
-- 3. PESERTA SESI (kahoot_players)
-- ------------------------------------------------------------------------------
create table if not exists public.kahoot_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.kahoot_sessions(id) on delete cascade,
  player_token text not null unique check (char_length(player_token) between 16 and 128),
  student_id uuid references public.students(id) on delete set null,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 40),
  avatar_key text not null default 'lion' check (char_length(btrim(avatar_key)) between 2 and 30),
  total_score integer not null default 0 check (total_score >= 0),
  streak integer not null default 0 check (streak >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  joined_at timestamptz not null default now()
);

create index if not exists idx_kahoot_players_session_id
  on public.kahoot_players (session_id);
create index if not exists idx_kahoot_players_student_id
  on public.kahoot_players (student_id);
create unique index if not exists uidx_kahoot_players_session_student
  on public.kahoot_players (session_id, student_id)
  where student_id is not null;

alter table public.kahoot_players enable row level security;
revoke all on table public.kahoot_players from anon;
grant select, delete on table public.kahoot_players to authenticated;

drop policy if exists kahoot_players_select on public.kahoot_players;
create policy kahoot_players_select on public.kahoot_players
  for select to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or exists (
        select 1
        from public.kahoot_sessions s
        where s.id = session_id
          and s.host_profile_id = (select auth.uid())
      )
    )
  );

drop policy if exists kahoot_players_delete on public.kahoot_players;
create policy kahoot_players_delete on public.kahoot_players
  for delete to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or exists (
        select 1
        from public.kahoot_sessions s
        where s.id = session_id
          and s.host_profile_id = (select auth.uid())
      )
    )
  );

-- ------------------------------------------------------------------------------
-- 4. JAWABAN PESERTA (kahoot_answers)
-- ------------------------------------------------------------------------------
create table if not exists public.kahoot_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.kahoot_sessions(id) on delete cascade,
  player_id uuid not null references public.kahoot_players(id) on delete cascade,
  question_index integer not null check (question_index >= 0),
  selected_option integer not null check (selected_option between 0 and 3),
  is_correct boolean not null,
  response_ms integer not null check (response_ms >= 0),
  points_awarded integer not null default 0 check (points_awarded >= 0),
  answered_at timestamptz not null default now(),
  unique (session_id, player_id, question_index)
);

create index if not exists idx_kahoot_answers_session_id
  on public.kahoot_answers (session_id);
create index if not exists idx_kahoot_answers_player_id
  on public.kahoot_answers (player_id);
create index if not exists idx_kahoot_answers_session_q
  on public.kahoot_answers (session_id, question_index);

alter table public.kahoot_answers enable row level security;
revoke all on table public.kahoot_answers from anon;
grant select on table public.kahoot_answers to authenticated;

drop policy if exists kahoot_answers_select on public.kahoot_answers;
create policy kahoot_answers_select on public.kahoot_answers
  for select to authenticated
  using (
    public.is_active_user()
    and (
      public.is_admin_or_super()
      or exists (
        select 1
        from public.kahoot_sessions s
        where s.id = session_id
          and s.host_profile_id = (select auth.uid())
      )
    )
  );
