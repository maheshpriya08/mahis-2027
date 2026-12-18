export type ThemePreference = "light" | "dark";

export type WorkspaceModuleType =
  | "personal"
  | "phd"
  | "study"
  | "finance"
  | "health"
  | "content"
  | "reading"
  | "self_development"
  | "custom";

export interface Profile {
  id: string;
  user_id: string;
  name: string;
  email: string;
  planner_name: string;
  theme_preference: ThemePreference;
  onboarding_completed: boolean;
  activity_checkin_enabled: boolean;
  activity_checkin_interval_hours: number;
  activity_checkin_start_time: string;
  activity_checkin_end_time: string;
  last_activity_checkin_slot: string;
  created_at: string;
  updated_at: string;
}

export interface CustomFieldDefinition {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  options?: string[];
}

export interface Workspace {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  module_type: WorkspaceModuleType;
  icon: string;
  accent_color: string;
  layout_mode: "grid" | "list" | "split";
  sort_order: number;
  is_visible: boolean;
  custom_categories: string[];
  custom_fields: CustomFieldDefinition[];
  dashboard_config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceSection {
  id: string;
  user_id: string;
  workspace_id: string;
  title: string;
  section_type: string;
  sort_order: number;
  is_visible: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceItem {
  id: string;
  user_id: string;
  workspace_id: string;
  section_id: string | null;
  title: string;
  description: string;
  category: string;
  status: string;
  due_date: string | null;
  custom_values: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type WidgetSize = "sm" | "md" | "lg" | "full";

export interface DashboardWidget {
  id: string;
  user_id: string;
  widget_type: string;
  title: string;
  size: WidgetSize;
  sort_order: number;
  is_visible: boolean;
  config: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface Quote {
  id: string;
  user_id: string;
  text: string;
  author: string;
  category: string;
  is_favorite: boolean;
  is_personal: boolean;
  created_at: string;
  updated_at: string;
}

export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  color: string;
  event_date: string;
  all_day: boolean;
  start_at: string | null;
  end_at: string | null;
  reminder_minutes: number | null;
  reminder_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TaskContext = "daily" | "monthly" | "phd" | "study" | "personal";
export type TaskPriority = "top" | "high" | "normal" | "low";
export type TaskStatus = "todo" | "in_progress" | "completed";

export interface Task {
  id: string;
  user_id: string;
  workspace_id: string | null;
  context: TaskContext;
  subject_id: string | null;
  title: string;
  description: string;
  category: string;
  priority: TaskPriority;
  is_priority: boolean;
  due_date: string | null;
  scheduled_date: string | null;
  time_slot_start: string | null;
  time_slot_end: string | null;
  year_month: string | null;
  status: TaskStatus;
  completed_at: string | null;
  reminder_at: string | null;
  reminder_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Routine {
  id: string;
  user_id: string;
  title: string;
  description: string;
  time_slot_start: string;
  time_slot_end: string;
  category: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  scope: "yearly" | "quarterly" | "monthly" | "self_development";
  title: string;
  description: string;
  category: string;
  quarter: number | null;
  year_month: string | null;
  target_date: string | null;
  progress: number;
  status: "active" | "completed" | "paused";
  created_at: string;
  updated_at: string;
}

export interface MonthlyReview {
  id: string;
  user_id: string;
  year_month: string;
  goals_completed: string;
  goals_not_completed: string;
  progress_made: string;
  achievements_lessons: string;
  areas_for_improvement: string;
  overall_reflection: string;
  productivity_score: number;
  created_at: string;
  updated_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  name: string;
  category: string;
  color: string;
  monthly_target: number;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface HabitLog {
  id: string;
  user_id: string;
  habit_id: string;
  log_date: string;
  completed: boolean;
  created_at: string;
}

export interface Countdown {
  id: string;
  user_id: string;
  event_name: string;
  target_date: string;
  category: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface StudySubject {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  target_date: string | null;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface FinanceCategory {
  id: string;
  user_id: string;
  name: string;
  kind: "income" | "expense" | "savings" | "investment" | "custom";
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FinanceFieldDef {
  id: string;
  user_id: string;
  field_key: string;
  label: string;
  field_type: "text" | "number" | "date" | "select";
  options: string[];
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface FinanceRecord {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  amount: number;
  record_date: string;
  notes: string;
  custom_values: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface HealthLog {
  id: string;
  user_id: string;
  log_date: string;
  steps: number;
  water_ml: number;
  sleep_hours: number;
  exercise_minutes: number;
  exercise_type: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  entry_date: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface SelfDevCategory {
  id: string;
  user_id: string;
  name: string;
  description: string;
  color: string;
  created_at: string;
  updated_at: string;
}

export interface SelfDevTracker {
  id: string;
  user_id: string;
  category_id: string | null;
  title: string;
  unit: string;
  target_value: number;
  created_at: string;
  updated_at: string;
}

export interface SelfDevLog {
  id: string;
  user_id: string;
  tracker_id: string;
  log_date: string;
  value: number;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface ContentChannel {
  id: string;
  user_id: string;
  name: string;
  platform: string;
  handle: string;
  description: string;
  color: string;
  statuses: string[];
  created_at: string;
  updated_at: string;
}

export interface ContentItem {
  id: string;
  user_id: string;
  channel_id: string | null;
  title: string;
  platform: string;
  category: string;
  idea: string;
  script: string;
  caption: string;
  hashtags: string;
  planned_date: string | null;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ContentAnalytics {
  id: string;
  user_id: string;
  channel_id: string | null;
  content_item_id: string | null;
  recorded_date: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  followers_gained: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ReadingItem {
  id: string;
  user_id: string;
  item_type: "book" | "article" | "research_paper";
  title: string;
  author: string;
  category: string;
  status: "to_read" | "reading" | "completed";
  start_date: string | null;
  completion_date: string | null;
  progress: number;
  rating: number | null;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface ReadingGoal {
  id: string;
  user_id: string;
  year: number;
  target_books: number;
  target_articles: number;
  target_papers: number;
  created_at: string;
  updated_at: string;
}

export interface VisionBoard {
  id: string;
  user_id: string;
  title: string;
  description: string;
  layout_mode: "masonry" | "grid" | "spotlight";
  created_at: string;
  updated_at: string;
}

export interface VisionItem {
  id: string;
  user_id: string;
  board_id: string;
  category: string;
  title: string;
  inspirational_text: string;
  image_url: string;
  drive_file_id: string | null;
  sort_order: number;
  span_size: "sm" | "md" | "lg";
  created_at: string;
  updated_at: string;
}

export interface BucketListItem {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  target_date: string | null;
  image_url: string;
  status: "planned" | "in_progress" | "completed";
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DriveFileLink {
  id: string;
  user_id: string;
  entity_type: string;
  entity_id: string;
  drive_file_id: string;
  file_name: string;
  mime_type: string;
  web_view_link: string;
  icon_link: string;
  created_at: string;
}

export interface YearArchive {
  id: string;
  user_id: string;
  year: number;
  is_archived: boolean;
  archived_at: string | null;
  summary_note: string;
  created_at: string;
  updated_at: string;
}
