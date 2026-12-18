"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CalendarDays,
  CheckCircle2,
  Circle,
  Flame,
  GripVertical,
  Heart,
  Hourglass,
  LayoutGrid,
  Plus,
  Quote as QuoteIcon,
  Settings2,
  Sparkles,
  Star,
  Target,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  daysRemainingIST,
  formatISTDate,
  formatISTTime,
  getCurrentYearMonthIST,
  getGreetingIST,
  getMonthGridDatesIST,
  getTodayIST,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select } from "@/components/ui/input";
import { QuickAddModal } from "@/components/planner/quick-add-modal";
import type {
  CalendarEvent,
  Countdown,
  DashboardWidget,
  Goal,
  Habit,
  HabitLog,
  MonthlyReview,
  Profile,
  Quote,
  Task,
  WidgetSize,
} from "@/types/database";

const WIDGET_CATALOG = [
  { widget_type: "quote", title: "Daily Inspiration", defaultSize: "full" as WidgetSize },
  { widget_type: "priorities", title: "Today's Priorities", defaultSize: "md" as WidgetSize },
  { widget_type: "tasks", title: "Today's Tasks", defaultSize: "md" as WidgetSize },
  { widget_type: "habits", title: "Habit Completion", defaultSize: "md" as WidgetSize },
  { widget_type: "upcoming_events", title: "Upcoming Events", defaultSize: "md" as WidgetSize },
  { widget_type: "goals", title: "2027 Goal Progress", defaultSize: "md" as WidgetSize },
  { widget_type: "countdowns", title: "Countdowns", defaultSize: "md" as WidgetSize },
  {
    widget_type: "productivity_score",
    title: "Monthly Productivity Score",
    defaultSize: "sm" as WidgetSize,
  },
  { widget_type: "calendar_overview", title: "Calendar Overview", defaultSize: "sm" as WidgetSize },
];

const SIZE_COL_CLASSES: Record<WidgetSize, string> = {
  sm: "col-span-12 md:col-span-6 xl:col-span-4",
  md: "col-span-12 md:col-span-6 xl:col-span-6",
  lg: "col-span-12 xl:col-span-8",
  full: "col-span-12",
};

interface SortableWidgetCardProps {
  widget: DashboardWidget;
  editMode: boolean;
  onResize: (widget: DashboardWidget, size: WidgetSize) => void;
  onRemove: (widget: DashboardWidget) => void;
  onConfigure: (widget: DashboardWidget) => void;
  children: React.ReactNode;
}

function SortableWidgetCard({
  widget,
  editMode,
  onResize,
  onRemove,
  onConfigure,
  children,
}: SortableWidgetCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widget.id,
    disabled: !editMode,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        SIZE_COL_CLASSES[widget.size] || SIZE_COL_CLASSES.md,
        isDragging && "z-20 opacity-80"
      )}
    >
      <Card
        className={cn(
          "h-full",
          editMode && "border-dashed border-accent/60 bg-surface-elevated"
        )}
      >
        {editMode ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                {...attributes}
                {...listeners}
                aria-label={`Drag ${widget.title}`}
                className="cursor-grab rounded-lg bg-surface-muted p-1.5 text-text-muted hover:text-text active:cursor-grabbing"
              >
                <GripVertical className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-rose">{widget.title}</span>
            </div>
            <div className="flex items-center gap-1">
              {(["sm", "md", "lg", "full"] as WidgetSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onResize(widget, sz)}
                  className={cn(
                    "rounded-md px-2 py-0.5 text-[10px] font-medium uppercase",
                    widget.size === sz
                      ? "bg-accent text-accent-foreground"
                      : "bg-surface-muted text-text-muted hover:text-text"
                  )}
                >
                  {sz}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onConfigure(widget)}
                aria-label="Configure widget"
                className="rounded-lg p-1 text-text-muted hover:bg-surface-muted hover:text-text"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onRemove(widget)}
                aria-label="Remove widget"
                className="rounded-lg p-1 text-danger hover:bg-danger/10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
        {children}
      </Card>
    </div>
  );
}

interface MyDayDashboardProps {
  profile: Profile;
  initialWidgets: DashboardWidget[];
  initialQuotes: Quote[];
  initialTasks: Task[];
  initialEvents: CalendarEvent[];
  initialHabits: Habit[];
  initialHabitLogs: HabitLog[];
  initialGoals: Goal[];
  initialCountdowns: Countdown[];
  initialReview: MonthlyReview | null;
}

export function MyDayDashboard({
  profile,
  initialWidgets,
  initialQuotes,
  initialTasks,
  initialEvents,
  initialHabits,
  initialHabitLogs,
  initialGoals,
  initialCountdowns,
  initialReview,
}: MyDayDashboardProps) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const currentMonth = getCurrentYearMonthIST();
  const greeting = getGreetingIST();

  const [widgets, setWidgets] = useState<DashboardWidget[]>(initialWidgets);
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [habits] = useState<Habit[]>(initialHabits);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>(initialHabitLogs);
  const [goals] = useState<Goal[]>(initialGoals);
  const [countdowns] = useState<Countdown[]>(initialCountdowns);
  const [review] = useState<MonthlyReview | null>(initialReview);

  const [editMode, setEditMode] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [addWidgetOpen, setAddWidgetOpen] = useState(false);
  const [configWidget, setConfigWidget] = useState<DashboardWidget | null>(null);
  const [configTitle, setConfigTitle] = useState("");
  const [configLimit, setConfigLimit] = useState(5);

  const [newWidgetType, setNewWidgetType] = useState("tasks");
  const [newWidgetTitle, setNewWidgetTitle] = useState("Focus Tasks");
  const [newWidgetSize, setNewWidgetSize] = useState<WidgetSize>("md");

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // Realtime subscription for live cross-device updates
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const refreshData = async () => {
      const [wRes, tRes, eRes, hlRes, qRes] = await Promise.all([
        supabase
          .from("dashboard_widgets")
          .select("*")
          .eq("user_id", profile.user_id)
          .order("sort_order", { ascending: true }),
        supabase
          .from("tasks")
          .select("*")
          .eq("user_id", profile.user_id)
          .or(`scheduled_date.eq.${todayIST},due_date.eq.${todayIST}`)
          .order("created_at", { ascending: false }),
        supabase
          .from("calendar_events")
          .select("*")
          .eq("user_id", profile.user_id)
          .gte("event_date", todayIST)
          .order("event_date", { ascending: true })
          .limit(20),
        supabase
          .from("habit_logs")
          .select("*")
          .eq("user_id", profile.user_id)
          .eq("log_date", todayIST),
        supabase.from("quotes").select("*").eq("user_id", profile.user_id),
      ]);

      if (wRes.data) setWidgets(wRes.data as DashboardWidget[]);
      if (tRes.data) setTasks(tRes.data as Task[]);
      if (eRes.data) setEvents(eRes.data as CalendarEvent[]);
      if (hlRes.data) setHabitLogs(hlRes.data as HabitLog[]);
      if (qRes.data) setQuotes(qRes.data as Quote[]);
    };

    const channel = supabase
      .channel("my-day-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `user_id=eq.${profile.user_id}` },
        refreshData
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "calendar_events",
          filter: `user_id=eq.${profile.user_id}`,
        },
        refreshData
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "habit_logs",
          filter: `user_id=eq.${profile.user_id}`,
        },
        refreshData
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "dashboard_widgets",
          filter: `user_id=eq.${profile.user_id}`,
        },
        refreshData
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [profile.user_id, todayIST]);

  // Daily deterministic quote from user's quotes pool
  const dailyQuote = useMemo(() => {
    if (quotes.length === 0) return null;
    const daySeed = Number(todayIST.replaceAll("-", "")) || 1;
    return quotes[daySeed % quotes.length];
  }, [quotes, todayIST]);

  const priorityTasks = useMemo(
    () => tasks.filter((t) => t.is_priority || t.priority === "top"),
    [tasks]
  );

  const completedHabitsSet = useMemo(
    () => new Set(habitLogs.filter((l) => l.completed).map((l) => l.habit_id)),
    [habitLogs]
  );

  const productivityScore = useMemo(() => {
    if (review && review.productivity_score > 0) return review.productivity_score;
    const taskRate =
      tasks.length > 0
        ? tasks.filter((t) => t.status === "completed").length / tasks.length
        : 0;
    const habitRate =
      habits.length > 0 ? completedHabitsSet.size / habits.length : 0;
    const goalRate =
      goals.length > 0
        ? goals.reduce((acc, g) => acc + g.progress, 0) / (goals.length * 100)
        : 0;
    return Math.round(((taskRate + habitRate + goalRate) / 3) * 100);
  }, [review, tasks, habits.length, completedHabitsSet.size, goals]);

  const toggleTaskComplete = async (task: Task) => {
    const supabase = createClient();
    if (!supabase) return;
    const nextStatus = task.status === "completed" ? "todo" : "completed";
    const { error } = await supabase
      .from("tasks")
      .update({
        status: nextStatus,
        completed_at: nextStatus === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", task.id);

    if (error) {
      notify({ title: "Failed to update task", description: error.message, type: "error" });
      return;
    }
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );
  };

  const toggleHabitToday = async (habit: Habit) => {
    const supabase = createClient();
    if (!supabase) return;
    const existing = habitLogs.find((l) => l.habit_id === habit.id && l.log_date === todayIST);

    if (existing) {
      const { error } = await supabase.from("habit_logs").delete().eq("id", existing.id);
      if (error) {
        notify({ title: "Failed to update habit", description: error.message, type: "error" });
        return;
      }
      setHabitLogs((prev) => prev.filter((l) => l.id !== existing.id));
    } else {
      const { data, error } = await supabase
        .from("habit_logs")
        .insert({
          user_id: profile.user_id,
          habit_id: habit.id,
          log_date: todayIST,
          completed: true,
        })
        .select("*")
        .single();
      if (error) {
        notify({ title: "Failed to log habit", description: error.message, type: "error" });
        return;
      }
      if (data) setHabitLogs((prev) => [...prev, data as HabitLog]);
    }
  };

  const toggleQuoteFavorite = async (quote: Quote) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = !quote.is_favorite;
    const { error } = await supabase
      .from("quotes")
      .update({ is_favorite: next })
      .eq("id", quote.id);
    if (!error) {
      setQuotes((prev) => prev.map((q) => (q.id === quote.id ? { ...q, is_favorite: next } : q)));
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = widgets.findIndex((w) => w.id === active.id);
    const newIndex = widgets.findIndex((w) => w.id === over.id);
    const reordered = arrayMove(widgets, oldIndex, newIndex).map((w, idx) => ({
      ...w,
      sort_order: idx + 1,
    }));
    setWidgets(reordered);

    const supabase = createClient();
    if (!supabase) return;
    await Promise.all(
      reordered.map((w) =>
        supabase.from("dashboard_widgets").update({ sort_order: w.sort_order }).eq("id", w.id)
      )
    );
    notify({ title: "Dashboard layout saved", type: "success" });
  };

  const handleResizeWidget = async (widget: DashboardWidget, size: WidgetSize) => {
    setWidgets((prev) => prev.map((w) => (w.id === widget.id ? { ...w, size } : w)));
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from("dashboard_widgets").update({ size }).eq("id", widget.id);
  };

  const handleRemoveWidget = async (widget: DashboardWidget) => {
    setWidgets((prev) => prev.filter((w) => w.id !== widget.id));
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from("dashboard_widgets").delete().eq("id", widget.id);
    notify({ title: "Widget removed", description: widget.title, type: "info" });
  };

  const handleAddWidget = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    const nextOrder =
      widgets.length > 0 ? Math.max(...widgets.map((w) => w.sort_order)) + 1 : 1;

    const { data, error } = await supabase
      .from("dashboard_widgets")
      .insert({
        user_id: profile.user_id,
        widget_type: newWidgetType,
        title: newWidgetTitle.trim() || "Custom Widget",
        size: newWidgetSize,
        sort_order: nextOrder,
        is_visible: true,
        config: { limit: 5 },
      })
      .select("*")
      .single();

    if (error) {
      notify({ title: "Could not add widget", description: error.message, type: "error" });
      return;
    }
    if (data) setWidgets((prev) => [...prev, data as DashboardWidget]);
    setAddWidgetOpen(false);
    notify({ title: "Widget added to My Day", type: "success" });
  };

  const handleSaveWidgetConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configWidget) return;
    const updatedConfig = { ...(configWidget.config || {}), limit: configLimit };
    const updatedTitle = configTitle.trim() || configWidget.title;

    setWidgets((prev) =>
      prev.map((w) =>
        w.id === configWidget.id ? { ...w, title: updatedTitle, config: updatedConfig } : w
      )
    );
    const supabase = createClient();
    if (supabase) {
      await supabase
        .from("dashboard_widgets")
        .update({ title: updatedTitle, config: updatedConfig })
        .eq("id", configWidget.id);
    }
    setConfigWidget(null);
    notify({ title: "Widget settings saved", type: "success" });
  };

  const renderWidgetBody = (widget: DashboardWidget) => {
    const limit = Number(widget.config?.limit) || 5;

    switch (widget.widget_type) {
      case "quote":
        return (
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-rose">
                <QuoteIcon className="h-3.5 w-3.5" />
                <span>{widget.title}</span>
                {dailyQuote?.category ? <Badge variant="accent">{dailyQuote.category}</Badge> : null}
              </div>
              <p className="font-serif text-xl font-medium leading-snug text-text">
                {dailyQuote
                  ? `“${dailyQuote.text}”`
                  : "“Design your days gently and deliberately.”"}
              </p>
              {dailyQuote ? (
                <p className="text-xs text-text-muted">— {dailyQuote.author}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {dailyQuote ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleQuoteFavorite(dailyQuote)}
                >
                  <Heart
                    className={cn(
                      "h-3.5 w-3.5",
                      dailyQuote.is_favorite && "fill-current text-rose"
                    )}
                  />
                  {dailyQuote.is_favorite ? "Saved" : "Save"}
                </Button>
              ) : null}
              <Link href="/quotes">
                <Button size="sm" variant="outline">
                  All Quotes
                </Button>
              </Link>
            </div>
          </div>
        );

      case "priorities":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle>{widget.title}</CardTitle>
                <CardDescription>Top focus items for {formatISTDate(todayIST, "d MMM")}</CardDescription>
              </div>
              <Link href="/daily" className="text-xs font-medium text-rose hover:underline">
                Daily Plan
              </Link>
            </CardHeader>
            <CardContent>
              {priorityTasks.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No top-priority tasks marked for today yet.
                </p>
              ) : (
                <ul className="space-y-2">
                  {priorityTasks.slice(0, limit).map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {task.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Star className="h-4 w-4 shrink-0 text-rose" />
                        )}
                        <span
                          className={cn(
                            "truncate text-sm",
                            task.status === "completed" && "text-text-subtle line-through"
                          )}
                        >
                          {task.title}
                        </span>
                      </button>
                      <Badge variant="accent">Priority</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </>
        );

      case "tasks":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle>{widget.title}</CardTitle>
                <CardDescription>
                  {tasks.filter((t) => t.status === "completed").length} of {tasks.length} completed
                </CardDescription>
              </div>
              <Link href="/daily" className="text-xs font-medium text-rose hover:underline">
                View All
              </Link>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Nothing scheduled for today. Use Quick Add to plan your day.
                </p>
              ) : (
                <ul className="space-y-2">
                  {tasks.slice(0, limit).map((task) => (
                    <li
                      key={task.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 hover:bg-surface-elevated"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {task.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-text-subtle" />
                        )}
                        <span
                          className={cn(
                            "truncate text-sm",
                            task.status === "completed" && "text-text-subtle line-through"
                          )}
                        >
                          {task.title}
                        </span>
                      </button>
                      {task.time_slot_start ? (
                        <span className="shrink-0 text-[11px] text-text-subtle">
                          {task.time_slot_start.slice(0, 5)}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </>
        );

      case "habits":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-rose" />
                  {widget.title}
                </CardTitle>
                <CardDescription>
                  {completedHabitsSet.size} of {habits.length} logged today
                </CardDescription>
              </div>
              <Link href="/habits" className="text-xs font-medium text-rose hover:underline">
                Habit Tracker
              </Link>
            </CardHeader>
            <CardContent>
              {habits.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Create custom habits in Habit Tracker to build daily consistency.
                </p>
              ) : (
                <div className="space-y-2">
                  {habits.slice(0, limit).map((habit) => {
                    const done = completedHabitsSet.has(habit.id);
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() => toggleHabitToday(habit)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors",
                          done
                            ? "border-success/30 bg-success/10"
                            : "border-border hover:bg-surface-elevated"
                        )}
                      >
                        <span className="text-sm font-medium text-text">{habit.name}</span>
                        <Badge variant={done ? "success" : "default"}>
                          {done ? "Done" : habit.category}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </>
        );

      case "upcoming_events":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-rose" />
                  {widget.title}
                </CardTitle>
                <CardDescription>Asia/Kolkata (IST)</CardDescription>
              </div>
              <Link href="/calendar" className="text-xs font-medium text-rose hover:underline">
                Calendar
              </Link>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="text-xs text-text-muted">No upcoming events scheduled.</p>
              ) : (
                <ul className="space-y-2">
                  {events.slice(0, limit).map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-text">{ev.title}</p>
                        <p className="text-[11px] text-text-muted">
                          {formatISTDate(ev.event_date, "EEE, d MMM")}
                          {ev.all_day
                            ? " • All day"
                            : ev.start_at
                            ? ` • ${formatISTTime(ev.start_at)}`
                            : ""}
                        </p>
                      </div>
                      <Badge variant="muted">{ev.category}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </>
        );

      case "goals":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-rose" />
                  {widget.title}
                </CardTitle>
                <CardDescription>Active 2027 goals</CardDescription>
              </div>
              <Link href="/yearly" className="text-xs font-medium text-rose hover:underline">
                2027 Overview
              </Link>
            </CardHeader>
            <CardContent>
              {goals.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Set your 2027 yearly and monthly goals to track progress here.
                </p>
              ) : (
                <div className="space-y-3">
                  {goals.slice(0, limit).map((g) => (
                    <div key={g.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-text">{g.title}</span>
                        <span className="text-text-muted">{g.progress}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${g.progress}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </>
        );

      case "countdowns":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Hourglass className="h-4 w-4 text-rose" />
                  {widget.title}
                </CardTitle>
                <CardDescription>Important 2027 dates</CardDescription>
              </div>
              <Link href="/countdowns" className="text-xs font-medium text-rose hover:underline">
                Manage
              </Link>
            </CardHeader>
            <CardContent>
              {countdowns.length === 0 ? (
                <p className="text-xs text-text-muted">No countdowns added yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {countdowns.slice(0, limit).map((cd) => {
                    const diff = daysRemainingIST(cd.target_date);
                    return (
                      <div
                        key={cd.id}
                        className="rounded-xl border border-border bg-surface-elevated p-3"
                      >
                        <p className="truncate text-xs font-medium text-text-muted">
                          {cd.event_name}
                        </p>
                        <p className="mt-1 font-serif text-2xl font-semibold text-rose">
                          {diff === 0
                            ? "Today"
                            : diff > 0
                            ? `${diff}d left`
                            : `${Math.abs(diff)}d ago`}
                        </p>
                        <p className="text-[11px] text-text-subtle">
                          {formatISTDate(cd.target_date, "d MMM yyyy")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </>
        );

      case "productivity_score":
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle>{widget.title}</CardTitle>
                <CardDescription>{formatISTDate(`${currentMonth}-01`, "MMMM yyyy")}</CardDescription>
              </div>
              <Link href="/monthly" className="text-xs font-medium text-rose hover:underline">
                Review
              </Link>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-3">
                <span className="font-serif text-4xl font-semibold text-rose">
                  {productivityScore}%
                </span>
                <span className="pb-1 text-xs text-text-muted">
                  Based on tasks, habits &amp; goals
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${productivityScore}%` }}
                />
              </div>
            </CardContent>
          </>
        );

      case "calendar_overview": {
        const gridDates = getMonthGridDatesIST(currentMonth);
        const eventSet = new Set(events.map((e) => e.event_date));
        return (
          <>
            <CardHeader>
              <div>
                <CardTitle>{widget.title}</CardTitle>
                <CardDescription>{formatISTDate(`${currentMonth}-01`, "MMMM yyyy")}</CardDescription>
              </div>
              <Link href="/calendar" className="text-xs font-medium text-rose hover:underline">
                Open
              </Link>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-text-subtle">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
                {gridDates.map((d) => {
                  const inMonth = d.startsWith(currentMonth);
                  const isToday = d === todayIST;
                  const hasEvent = eventSet.has(d);
                  return (
                    <Link
                      key={d}
                      href={`/daily?date=${d}`}
                      className={cn(
                        "relative flex h-7 items-center justify-center rounded-lg text-[11px] transition-colors",
                        !inMonth && "text-text-subtle/40",
                        inMonth && "text-text hover:bg-surface-muted",
                        isToday && "bg-accent font-semibold text-accent-foreground hover:bg-accent"
                      )}
                    >
                      {Number(d.slice(8, 10))}
                      {hasEvent && !isToday ? (
                        <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-rose" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border bg-surface p-6 shadow-soft sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-rose">
            <Sparkles className="h-3.5 w-3.5" />
            <span>My Day • {formatISTDate(todayIST, "EEEE, d MMMM yyyy")} (IST)</span>
          </div>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-text">
            {greeting}, {profile.name}
          </h1>
          <p className="mt-1 text-xs text-text-muted">
            {tasks.filter((t) => t.status !== "completed").length} open tasks today •{" "}
            {events.filter((e) => e.event_date === todayIST).length} events today
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={() => setQuickAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Quick Add
          </Button>
          <Button
            variant={editMode ? "secondary" : "outline"}
            size="sm"
            onClick={() => setEditMode((v) => !v)}
          >
            <LayoutGrid className="h-4 w-4" />
            {editMode ? "Done Customizing" : "Customize Dashboard"}
          </Button>
          {editMode ? (
            <Button variant="outline" size="sm" onClick={() => setAddWidgetOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Widget
            </Button>
          ) : null}
        </div>
      </div>

      {/* Persistent Sortable Widget Grid */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={widgets.map((w) => w.id)} strategy={rectSortingStrategy}>
          <div className="grid grid-cols-12 gap-4">
            {widgets
              .filter((w) => w.is_visible)
              .map((widget) => (
                <SortableWidgetCard
                  key={widget.id}
                  widget={widget}
                  editMode={editMode}
                  onResize={handleResizeWidget}
                  onRemove={handleRemoveWidget}
                  onConfigure={(w) => {
                    setConfigWidget(w);
                    setConfigTitle(w.title);
                    setConfigLimit(Number(w.config?.limit) || 5);
                  }}
                >
                  {renderWidgetBody(widget)}
                </SortableWidgetCard>
              ))}
          </div>
        </SortableContext>
      </DndContext>

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        userId={profile.user_id}
      />

      {/* Add Widget Modal */}
      <Modal
        open={addWidgetOpen}
        onClose={() => setAddWidgetOpen(false)}
        title="Add Dashboard Widget"
        description="Choose a widget to add to your My Day layout."
      >
        <form onSubmit={handleAddWidget} className="space-y-4">
          <div>
            <Label htmlFor="widget-type">Widget Type</Label>
            <Select
              id="widget-type"
              value={newWidgetType}
              onChange={(e) => {
                const nextType = e.target.value;
                setNewWidgetType(nextType);
                const found = WIDGET_CATALOG.find((c) => c.widget_type === nextType);
                if (found) {
                  setNewWidgetTitle(found.title);
                  setNewWidgetSize(found.defaultSize);
                }
              }}
            >
              {WIDGET_CATALOG.map((item) => (
                <option key={item.widget_type} value={item.widget_type}>
                  {item.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="widget-title">Custom Title</Label>
            <Input
              id="widget-title"
              value={newWidgetTitle}
              onChange={(e) => setNewWidgetTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="widget-size">Widget Size</Label>
            <Select
              id="widget-size"
              value={newWidgetSize}
              onChange={(e) => setNewWidgetSize(e.target.value as WidgetSize)}
            >
              <option value="sm">Small (1/3 width)</option>
              <option value="md">Medium (1/2 width)</option>
              <option value="lg">Large (2/3 width)</option>
              <option value="full">Full width</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAddWidgetOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Widget</Button>
          </div>
        </form>
      </Modal>

      {/* Configure Widget Modal */}
      <Modal
        open={Boolean(configWidget)}
        onClose={() => setConfigWidget(null)}
        title="Configure Widget"
      >
        <form onSubmit={handleSaveWidgetConfig} className="space-y-4">
          <div>
            <Label htmlFor="cfg-title">Widget Title</Label>
            <Input
              id="cfg-title"
              value={configTitle}
              onChange={(e) => setConfigTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="cfg-limit">Max Items Displayed</Label>
            <Input
              id="cfg-limit"
              type="number"
              min={1}
              max={20}
              value={configLimit}
              onChange={(e) => setConfigLimit(Number(e.target.value) || 5)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfigWidget(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Changes</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
