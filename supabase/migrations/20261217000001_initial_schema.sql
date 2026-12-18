-- Mahi's 2027 — Initial PostgreSQL Schema & Row Level Security
-- Target year: January 1, 2027 – December 31, 2027
-- Timezone convention: Date-only columns use DATE (YYYY-MM-DD in Asia/Kolkata);
-- timed events & metadata use TIMESTAMPTZ.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Shared updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. User Profile (strictly Name, Email, Planner Name, Theme, Onboarding state)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Mahi',
  email TEXT NOT NULL DEFAULT '',
  planner_name TEXT NOT NULL DEFAULT 'Mahi''s 2027',
  theme_preference TEXT NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'dark')),
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Customizable Workspaces & Sections
CREATE TABLE public.workspaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  module_type TEXT NOT NULL DEFAULT 'custom' CHECK (
    module_type IN (
      'personal',
      'phd',
      'study',
      'finance',
      'health',
      'content',
      'reading',
      'self_development',
      'custom'
    )
  ),
  icon TEXT NOT NULL DEFAULT 'Sparkles',
  accent_color TEXT NOT NULL DEFAULT '#E892AE',
  layout_mode TEXT NOT NULL DEFAULT 'grid' CHECK (layout_mode IN ('grid', 'list', 'split')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  custom_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  dashboard_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

CREATE TABLE public.workspace_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  section_type TEXT NOT NULL DEFAULT 'list',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Custom records for user-created custom workspaces/sections
CREATE TABLE public.workspace_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  section_id UUID REFERENCES public.workspace_sections(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  due_date DATE,
  custom_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. My Day Dashboard Widgets (Persistent layout, size, order, config)
CREATE TABLE public.dashboard_widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_type TEXT NOT NULL,
  title TEXT NOT NULL,
  size TEXT NOT NULL DEFAULT 'md' CHECK (size IN ('sm', 'md', 'lg', 'full')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Motivational Quotes
CREATE TABLE public.quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT 'Unknown',
  category TEXT NOT NULL DEFAULT 'Mindset',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_personal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Calendar Events (IST timed & date-only events, NO recurring rules, NO expenses)
CREATE TABLE public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Personal',
  color TEXT NOT NULL DEFAULT '#E892AE',
  event_date DATE NOT NULL,
  all_day BOOLEAN NOT NULL DEFAULT FALSE,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  reminder_minutes INTEGER,
  reminder_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tasks (Daily, Monthly, PhD & Research, Study & Learning)
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_id UUID REFERENCES public.workspaces(id) ON DELETE SET NULL,
  context TEXT NOT NULL DEFAULT 'daily' CHECK (
    context IN ('daily', 'monthly', 'phd', 'study', 'personal')
  ),
  subject_id UUID,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('top', 'high', 'normal', 'low')),
  is_priority BOOLEAN NOT NULL DEFAULT FALSE,
  due_date DATE,
  scheduled_date DATE,
  time_slot_start TIME,
  time_slot_end TIME,
  year_month TEXT, -- e.g., '2027-03'
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  reminder_at TIMESTAMPTZ,
  reminder_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Daily Routines (No recurring automation)
CREATE TABLE public.routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  time_slot_start TIME NOT NULL,
  time_slot_end TIME NOT NULL,
  category TEXT NOT NULL DEFAULT 'Morning',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Goals & Quarterly Milestones (Yearly 2027, Monthly, Self-Development)
CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope TEXT NOT NULL DEFAULT 'yearly' CHECK (scope IN ('yearly', 'quarterly', 'monthly', 'self_development')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Personal',
  quarter INTEGER CHECK (quarter IN (1, 2, 3, 4)),
  year_month TEXT, -- e.g., '2027-05'
  target_date DATE,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Monthly Reviews
CREATE TABLE public.monthly_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year_month TEXT NOT NULL, -- '2027-01'..'2027-12'
  goals_completed TEXT NOT NULL DEFAULT '',
  goals_not_completed TEXT NOT NULL DEFAULT '',
  progress_made TEXT NOT NULL DEFAULT '',
  achievements_lessons TEXT NOT NULL DEFAULT '',
  areas_for_improvement TEXT NOT NULL DEFAULT '',
  overall_reflection TEXT NOT NULL DEFAULT '',
  productivity_score INTEGER NOT NULL DEFAULT 0 CHECK (productivity_score >= 0 AND productivity_score <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, year_month)
);

-- 10. Habits & Habit Logs
CREATE TABLE public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Wellness',
  color TEXT NOT NULL DEFAULT '#E892AE',
  monthly_target INTEGER NOT NULL DEFAULT 25 CHECK (monthly_target >= 1 AND monthly_target <= 31),
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id UUID NOT NULL REFERENCES public.habits(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (habit_id, log_date)
);

-- 11. Countdowns
CREATE TABLE public.countdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  target_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT 'Milestone',
  color TEXT NOT NULL DEFAULT '#E892AE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Study & Learning Subjects
CREATE TABLE public.study_subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#E892AE',
  target_date DATE,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Finance Workspace (User-configured categories & custom fields; separate from Calendar)
CREATE TABLE public.finance_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'expense' CHECK (kind IN ('income', 'expense', 'savings', 'investment', 'custom')),
  color TEXT NOT NULL DEFAULT '#E892AE',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.finance_field_defs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_type TEXT NOT NULL DEFAULT 'text' CHECK (field_type IN ('text', 'number', 'date', 'select')),
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, field_key)
);

CREATE TABLE public.finance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.finance_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  record_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  custom_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Health & Fitness Logs
CREATE TABLE public.health_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  steps INTEGER NOT NULL DEFAULT 0 CHECK (steps >= 0),
  water_ml INTEGER NOT NULL DEFAULT 0 CHECK (water_ml >= 0),
  sleep_hours NUMERIC(4, 2) NOT NULL DEFAULT 0 CHECK (sleep_hours >= 0 AND sleep_hours <= 24),
  exercise_minutes INTEGER NOT NULL DEFAULT 0 CHECK (exercise_minutes >= 0),
  exercise_type TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, log_date)
);

-- 15. Daily Journal (Simple, dated, text-only; NO mood tracking)
CREATE TABLE public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_date DATE NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. Self-Development Workspace
CREATE TABLE public.self_dev_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#E892AE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.self_dev_trackers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.self_dev_categories(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'points',
  target_value NUMERIC(10, 2) NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.self_dev_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tracker_id UUID NOT NULL REFERENCES public.self_dev_trackers(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  value NUMERIC(10, 2) NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Content Creation Workspace (Multi-channel CMS + manual analytics)
CREATE TABLE public.content_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT 'YouTube',
  handle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#E892AE',
  statuses JSONB NOT NULL DEFAULT '["Idea","Planning","Script writing","Production","Editing","Scheduled","Published"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.content_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel_id UUID REFERENCES public.content_channels(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  idea TEXT NOT NULL DEFAULT '',
  script TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT NOT NULL DEFAULT '',
  planned_date DATE,
  status TEXT NOT NULL DEFAULT 'Idea',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.content_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel_id UUID REFERENCES public.content_channels(id) ON DELETE CASCADE,
  content_item_id UUID REFERENCES public.content_items(id) ON DELETE SET NULL,
  recorded_date DATE NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  followers_gained INTEGER NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Reading Tracker
CREATE TABLE public.reading_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL DEFAULT 'book' CHECK (item_type IN ('book', 'article', 'research_paper')),
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'to_read' CHECK (status IN ('to_read', 'reading', 'completed')),
  start_date DATE,
  completion_date DATE,
  progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.reading_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year INTEGER NOT NULL DEFAULT 2027,
  target_books INTEGER NOT NULL DEFAULT 12,
  target_articles INTEGER NOT NULL DEFAULT 24,
  target_papers INTEGER NOT NULL DEFAULT 24,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, year)
);

-- 19. Vision Board
CREATE TABLE public.vision_boards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  layout_mode TEXT NOT NULL DEFAULT 'masonry' CHECK (layout_mode IN ('masonry', 'grid', 'spotlight')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.vision_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  board_id UUID NOT NULL REFERENCES public.vision_boards(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'Dream',
  title TEXT NOT NULL DEFAULT '',
  inspirational_text TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  drive_file_id TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  span_size TEXT NOT NULL DEFAULT 'md' CHECK (span_size IN ('sm', 'md', 'lg')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. Bucket List
CREATE TABLE public.bucket_list_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Experience',
  target_date DATE,
  image_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'completed')),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. Google Drive Integration
CREATE TABLE public.google_drive_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  google_email TEXT NOT NULL DEFAULT '',
  encrypted_access_token TEXT NOT NULL DEFAULT '',
  encrypted_refresh_token TEXT NOT NULL DEFAULT '',
  token_expires_at TIMESTAMPTZ,
  scope TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'expired', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.drive_file_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL, -- e.g. 'vision_item', 'task', 'content_item', 'reading_item', 'bucket_list_item'
  entity_id UUID NOT NULL,
  drive_file_id TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT '',
  web_view_link TEXT NOT NULL,
  icon_link TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. Year Archives (2027 End-of-Year Archive without auto-creating 2028)
CREATE TABLE public.year_archives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  year INTEGER NOT NULL DEFAULT 2027,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  archived_at TIMESTAMPTZ,
  summary_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, year)
);

-- Indexes for fast queries & search
CREATE INDEX idx_tasks_user_date ON public.tasks (user_id, scheduled_date, due_date);
CREATE INDEX idx_tasks_user_context ON public.tasks (user_id, context, status);
CREATE INDEX idx_calendar_events_user_date ON public.calendar_events (user_id, event_date);
CREATE INDEX idx_habit_logs_user_date ON public.habit_logs (user_id, log_date);
CREATE INDEX idx_journal_entries_user_date ON public.journal_entries (user_id, entry_date);
CREATE INDEX idx_health_logs_user_date ON public.health_logs (user_id, log_date);
CREATE INDEX idx_finance_records_user_date ON public.finance_records (user_id, record_date);
CREATE INDEX idx_content_items_user_date ON public.content_items (user_id, planned_date, status);
CREATE INDEX idx_drive_links_entity ON public.drive_file_links (user_id, entity_type, entity_id);

-- Updated_at triggers
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'workspaces', 'workspace_sections', 'workspace_items',
    'dashboard_widgets', 'quotes', 'calendar_events', 'tasks', 'routines',
    'goals', 'monthly_reviews', 'habits', 'countdowns', 'study_subjects',
    'finance_categories', 'finance_field_defs', 'finance_records',
    'health_logs', 'journal_entries', 'self_dev_categories',
    'self_dev_trackers', 'self_dev_logs', 'content_channels', 'content_items',
    'content_analytics', 'reading_items', 'reading_goals', 'vision_boards',
    'vision_items', 'bucket_list_items', 'google_drive_connections', 'year_archives'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      t, t
    );
  END LOOP;
END;
$$;

-- Enable Row Level Security & per-user isolation policies across all tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles', 'workspaces', 'workspace_sections', 'workspace_items',
    'dashboard_widgets', 'quotes', 'calendar_events', 'tasks', 'routines',
    'goals', 'monthly_reviews', 'habits', 'habit_logs', 'countdowns',
    'study_subjects', 'finance_categories', 'finance_field_defs',
    'finance_records', 'health_logs', 'journal_entries',
    'self_dev_categories', 'self_dev_trackers', 'self_dev_logs',
    'content_channels', 'content_items', 'content_analytics',
    'reading_items', 'reading_goals', 'vision_boards', 'vision_items',
    'bucket_list_items', 'google_drive_connections', 'drive_file_links',
    'year_archives'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (auth.uid() = user_id);',
      t || '_select_own', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id);',
      t || '_insert_own', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);',
      t || '_update_own', t
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (auth.uid() = user_id);',
      t || '_delete_own', t
    );
  END LOOP;
END;
$$;

-- Onboarding & Default Seed Function (runs as authenticated user)
CREATE OR REPLACE FUNCTION public.initialize_user_planner(
  p_name TEXT,
  p_email TEXT,
  p_planner_name TEXT DEFAULT 'Mahi''s 2027'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_existing_count INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.profiles (id, user_id, name, email, planner_name, onboarding_completed)
  VALUES (v_uid, v_uid, COALESCE(NULLIF(TRIM(p_name), ''), 'Mahi'), COALESCE(TRIM(p_email), ''), COALESCE(NULLIF(TRIM(p_planner_name), ''), 'Mahi''s 2027'), TRUE)
  ON CONFLICT (user_id) DO UPDATE SET
    name = EXCLUDED.name,
    email = EXCLUDED.email,
    planner_name = EXCLUDED.planner_name,
    onboarding_completed = TRUE;

  SELECT COUNT(*) INTO v_existing_count FROM public.workspaces WHERE user_id = v_uid;
  IF v_existing_count = 0 THEN
    INSERT INTO public.workspaces (user_id, slug, name, module_type, icon, sort_order) VALUES
      (v_uid, 'personal', 'Personal', 'personal', 'Heart', 1),
      (v_uid, 'phd-research', 'PhD & Research', 'phd', 'GraduationCap', 2),
      (v_uid, 'study-learning', 'Study & Learning', 'study', 'BookOpen', 3),
      (v_uid, 'finance', 'Finance', 'finance', 'Wallet', 4),
      (v_uid, 'health-fitness', 'Health & Fitness', 'health', 'Activity', 5),
      (v_uid, 'content-creation', 'Content Creation', 'content', 'Sparkles', 6),
      (v_uid, 'reading', 'Reading', 'reading', 'Library', 7),
      (v_uid, 'self-development', 'Self Development', 'self_development', 'Compass', 8);
  END IF;

  SELECT COUNT(*) INTO v_existing_count FROM public.dashboard_widgets WHERE user_id = v_uid;
  IF v_existing_count = 0 THEN
    INSERT INTO public.dashboard_widgets (user_id, widget_type, title, size, sort_order) VALUES
      (v_uid, 'quote', 'Daily Inspiration', 'full', 1),
      (v_uid, 'priorities', 'Today''s Priorities', 'md', 2),
      (v_uid, 'tasks', 'Today''s Tasks', 'md', 3),
      (v_uid, 'habits', 'Habit Completion', 'md', 4),
      (v_uid, 'upcoming_events', 'Upcoming Events', 'md', 5),
      (v_uid, 'goals', '2027 Goal Progress', 'md', 6),
      (v_uid, 'countdowns', 'Countdowns', 'md', 7),
      (v_uid, 'productivity_score', 'Monthly Productivity Score', 'sm', 8),
      (v_uid, 'calendar_overview', 'Calendar Overview', 'sm', 9);
  END IF;

  SELECT COUNT(*) INTO v_existing_count FROM public.quotes WHERE user_id = v_uid;
  IF v_existing_count = 0 THEN
    INSERT INTO public.quotes (user_id, text, author, category, is_favorite, is_personal) VALUES
      (v_uid, 'Small daily steps in the right direction build an extraordinary year.', 'Mahi''s 2027', 'Consistency', TRUE, FALSE),
      (v_uid, 'Discipline is choosing between what you want now and what you want most.', 'Abraham Lincoln', 'Focus', FALSE, FALSE),
      (v_uid, 'Research is formalized curiosity. It is poking and prying with a purpose.', 'Zora Neale Hurston', 'Academic', FALSE, FALSE),
      (v_uid, 'Protect your peace, honor your pace, and let your work speak gently.', 'Mahi''s 2027', 'Mindset', FALSE, FALSE),
      (v_uid, 'A year from now you will wish you had started today.', 'Karen Lamb', 'Action', FALSE, FALSE);
  END IF;
END;
$$;

-- Enable Realtime publication for core synced tables
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE
      public.profiles,
      public.workspaces,
      public.workspace_sections,
      public.workspace_items,
      public.dashboard_widgets,
      public.tasks,
      public.calendar_events,
      public.habits,
      public.habit_logs,
      public.goals,
      public.countdowns,
      public.routines,
      public.journal_entries,
      public.health_logs,
      public.finance_records,
      public.content_items,
      public.reading_items;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END;
$$;
