"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Save,
  Target,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatISTDate,
  get2027Months,
  getMonthDaysIST,
  getMonthGridDatesIST,
  getTodayIST,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type {
  CalendarEvent,
  Goal,
  Habit,
  HabitLog,
  MonthlyReview,
  Task,
} from "@/types/database";

export function MonthlyClient({
  userId,
  initialGoals,
  initialTasks,
  initialHabits,
  initialHabitLogs,
  initialEvents,
  initialReviews,
}: {
  userId: string;
  initialGoals: Goal[];
  initialTasks: Task[];
  initialHabits: Habit[];
  initialHabitLogs: HabitLog[];
  initialEvents: CalendarEvent[];
  initialReviews: MonthlyReview[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const months = useMemo(() => get2027Months(), []);
  const [selectedMonth, setSelectedMonth] = useState(
    todayIST.startsWith("2027-") ? todayIST.slice(0, 7) : "2027-01"
  );

  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [habits] = useState<Habit[]>(initialHabits);
  const [habitLogs] = useState<HabitLog[]>(initialHabitLogs);
  const [events] = useState<CalendarEvent[]>(initialEvents);
  const [reviews, setReviews] = useState<MonthlyReview[]>(initialReviews);

  // Review state synced to selectedMonth
  const existingReview = useMemo(
    () => reviews.find((r) => r.year_month === selectedMonth) || null,
    [reviews, selectedMonth]
  );

  const [reviewForm, setReviewForm] = useState({
    goals_completed: existingReview?.goals_completed || "",
    goals_not_completed: existingReview?.goals_not_completed || "",
    progress_made: existingReview?.progress_made || "",
    achievements_lessons: existingReview?.achievements_lessons || "",
    areas_for_improvement: existingReview?.areas_for_improvement || "",
    overall_reflection: existingReview?.overall_reflection || "",
    productivity_score: existingReview?.productivity_score ?? 0,
  });

  const handleSelectMonth = (ym: string) => {
    setSelectedMonth(ym);
    const rev = reviews.find((r) => r.year_month === ym);
    setReviewForm({
      goals_completed: rev?.goals_completed || "",
      goals_not_completed: rev?.goals_not_completed || "",
      progress_made: rev?.progress_made || "",
      achievements_lessons: rev?.achievements_lessons || "",
      areas_for_improvement: rev?.areas_for_improvement || "",
      overall_reflection: rev?.overall_reflection || "",
      productivity_score: rev?.productivity_score ?? 0,
    });
  };

  // Monthly Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalDesc, setGoalDesc] = useState("");
  const [goalCategory, setGoalCategory] = useState("Personal");
  const [goalProgress, setGoalProgress] = useState(0);

  // Monthly Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(`${selectedMonth}-15`);
  const [taskPriority, setTaskPriority] = useState<"top" | "high" | "normal" | "low">("normal");

  const monthGoals = useMemo(
    () => goals.filter((g) => g.scope === "monthly" && g.year_month === selectedMonth),
    [goals, selectedMonth]
  );

  const monthTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          t.year_month === selectedMonth ||
          (t.due_date && t.due_date.startsWith(selectedMonth)) ||
          (t.scheduled_date && t.scheduled_date.startsWith(selectedMonth))
      ),
    [tasks, selectedMonth]
  );

  const monthEvents = useMemo(
    () => events.filter((e) => e.event_date.startsWith(selectedMonth)),
    [events, selectedMonth]
  );

  const monthGrid = useMemo(() => getMonthGridDatesIST(selectedMonth), [selectedMonth]);
  const monthDaysCount = useMemo(() => getMonthDaysIST(selectedMonth).length, [selectedMonth]);

  const computedProductivityScore = useMemo(() => {
    const taskRate =
      monthTasks.length > 0
        ? monthTasks.filter((t) => t.status === "completed").length / monthTasks.length
        : 0;
    const goalRate =
      monthGoals.length > 0
        ? monthGoals.reduce((sum, g) => sum + g.progress, 0) / (monthGoals.length * 100)
        : 0;
    const totalHabitTarget = habits.reduce((acc, h) => acc + Math.min(h.monthly_target, monthDaysCount), 0);
    const monthHabitDone = habitLogs.filter(
      (l) => l.completed && l.log_date.startsWith(selectedMonth)
    ).length;
    const habitRate = totalHabitTarget > 0 ? Math.min(1, monthHabitDone / totalHabitTarget) : 0;

    return Math.round(((taskRate + goalRate + habitRate) / 3) * 100);
  }, [monthTasks, monthGoals, habits, habitLogs, selectedMonth, monthDaysCount]);

  const openGoalModal = (g?: Goal) => {
    if (g) {
      setEditingGoal(g);
      setGoalTitle(g.title);
      setGoalDesc(g.description);
      setGoalCategory(g.category);
      setGoalProgress(g.progress);
    } else {
      setEditingGoal(null);
      setGoalTitle("");
      setGoalDesc("");
      setGoalCategory("Personal");
      setGoalProgress(0);
    }
    setGoalModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      scope: "monthly" as const,
      title: goalTitle.trim(),
      description: goalDesc.trim(),
      category: goalCategory.trim() || "Personal",
      year_month: selectedMonth,
      progress: Math.max(0, Math.min(100, goalProgress)),
      status: goalProgress >= 100 ? ("completed" as const) : ("active" as const),
    };

    if (editingGoal) {
      const { data, error } = await supabase
        .from("goals")
        .update(payload)
        .eq("id", editingGoal.id)
        .select("*")
        .single();
      if (!error && data) {
        setGoals((prev) => prev.map((x) => (x.id === editingGoal.id ? (data as Goal) : x)));
        notify({ title: "Monthly goal updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase.from("goals").insert(payload).select("*").single();
      if (!error && data) {
        setGoals((prev) => [data as Goal, ...prev]);
        notify({ title: "Monthly goal added", type: "success" });
      }
    }
    setGoalModalOpen(false);
  };

  const deleteGoal = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (!error) setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const handleAddMonthlyTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        context: "monthly",
        title: taskTitle.trim(),
        priority: taskPriority,
        is_priority: taskPriority === "top",
        due_date: taskDue || null,
        year_month: selectedMonth,
        status: "todo",
      })
      .select("*")
      .single();

    if (!error && data) {
      setTasks((prev) => [data as Task, ...prev]);
      setTaskTitle("");
      setTaskModalOpen(false);
      notify({ title: "Monthly task allocated", type: "success" });
    }
  };

  const toggleTask = async (task: Task) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = task.status === "completed" ? "todo" : "completed";
    const { error } = await supabase
      .from("tasks")
      .update({
        status: next,
        completed_at: next === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", task.id);
    if (!error) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    const scoreToSave =
      reviewForm.productivity_score > 0
        ? reviewForm.productivity_score
        : computedProductivityScore;

    const { data, error } = await supabase
      .from("monthly_reviews")
      .upsert(
        {
          user_id: userId,
          year_month: selectedMonth,
          ...reviewForm,
          productivity_score: scoreToSave,
        },
        { onConflict: "user_id,year_month" }
      )
      .select("*")
      .single();

    if (error) {
      notify({ title: "Could not save monthly review", description: error.message, type: "error" });
      return;
    }

    if (data) {
      const saved = data as MonthlyReview;
      setReviews((prev) => {
        const exists = prev.some((r) => r.year_month === selectedMonth);
        return exists
          ? prev.map((r) => (r.year_month === selectedMonth ? saved : r))
          : [...prev, saved];
      });
    }
    notify({ title: "Monthly review saved", type: "success" });
  };

  const eventDatesSet = new Set(monthEvents.map((e) => e.event_date));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Monthly Planning</h1>
          <p className="text-xs text-text-muted">
            Goals, priorities, task allocation, habit targets, important dates &amp; monthly review.
          </p>
        </div>

        <Select
          value={selectedMonth}
          onChange={(e) => handleSelectMonth(e.target.value)}
          className="w-full sm:w-52"
          aria-label="Select 2027 month"
        >
          {months.map((m) => (
            <option key={m.yearMonth} value={m.yearMonth}>
              {m.label}
            </option>
          ))}
        </Select>
      </div>

      {/* Month Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs text-text-muted">Monthly Productivity Score</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-rose">
            {reviewForm.productivity_score > 0
              ? reviewForm.productivity_score
              : computedProductivityScore}
            %
          </p>
          <p className="text-[11px] text-text-subtle">Auto-calculated: {computedProductivityScore}%</p>
        </Card>
        <Card>
          <p className="text-xs text-text-muted">Monthly Goals</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-text">
            {monthGoals.filter((g) => g.progress >= 100).length}/{monthGoals.length}
          </p>
          <p className="text-[11px] text-text-subtle">Goals completed</p>
        </Card>
        <Card>
          <p className="text-xs text-text-muted">Allocated Tasks</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-text">
            {monthTasks.filter((t) => t.status === "completed").length}/{monthTasks.length}
          </p>
          <p className="text-[11px] text-text-subtle">Tasks finished</p>
        </Card>
        <Card>
          <p className="text-xs text-text-muted">Important Dates</p>
          <p className="mt-1 font-serif text-3xl font-semibold text-text">{monthEvents.length}</p>
          <p className="text-[11px] text-text-subtle">Events in {formatISTDate(`${selectedMonth}-01`, "MMMM")}</p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Goals + Task Allocation */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-rose" />
                  Monthly Goals &amp; Priorities
                </CardTitle>
                <CardDescription>{formatISTDate(`${selectedMonth}-01`, "MMMM yyyy")}</CardDescription>
              </div>
              <Button size="sm" onClick={() => openGoalModal()}>
                <Plus className="h-3.5 w-3.5" /> Add Goal
              </Button>
            </CardHeader>
            <CardContent>
              {monthGoals.length === 0 ? (
                <p className="text-xs text-text-muted">
                  No monthly goals yet. Set clear intentions for this month.
                </p>
              ) : (
                <div className="space-y-3">
                  {monthGoals.map((g) => (
                    <div
                      key={g.id}
                      className="rounded-xl border border-border bg-surface-elevated p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-text">{g.title}</p>
                            <Badge variant="accent">{g.category}</Badge>
                          </div>
                          {g.description ? (
                            <p className="mt-1 text-xs text-text-muted">{g.description}</p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openGoalModal(g)}>
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteGoal(g.id)}
                            className="text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${g.progress}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium text-text-muted">{g.progress}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Monthly Task Allocation</CardTitle>
                <CardDescription>Tasks scheduled or due in {selectedMonth}</CardDescription>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setTaskDue(`${selectedMonth}-15`);
                  setTaskModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Allocate Task
              </Button>
            </CardHeader>
            <CardContent>
              {monthTasks.length === 0 ? (
                <p className="text-xs text-text-muted">No tasks allocated to this month yet.</p>
              ) : (
                <ul className="space-y-2">
                  {monthTasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(t)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {t.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-text-subtle" />
                        )}
                        <span
                          className={cn(
                            "truncate text-sm",
                            t.status === "completed" && "text-text-subtle line-through"
                          )}
                        >
                          {t.title}
                        </span>
                      </button>
                      {t.due_date ? (
                        <Badge variant="muted">{formatISTDate(t.due_date, "d MMM")}</Badge>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Monthly Calendar + Habit Targets + Important Dates */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Monthly Calendar</CardTitle>
                <CardDescription>Click any date to open Daily Planning</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-text-subtle">
                {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-7 gap-1 text-center text-xs">
                {monthGrid.map((d) => {
                  const inM = d.startsWith(selectedMonth);
                  const hasEv = eventDatesSet.has(d);
                  return (
                    <Link
                      key={d}
                      href={`/daily?date=${d}`}
                      className={cn(
                        "relative flex h-8 items-center justify-center rounded-lg text-xs transition-colors",
                        !inM && "opacity-30",
                        inM && "hover:bg-surface-muted",
                        d === todayIST && "bg-accent font-semibold text-accent-foreground"
                      )}
                    >
                      {Number(d.slice(8, 10))}
                      {hasEv && d !== todayIST ? (
                        <span className="absolute bottom-1 h-1 w-1 rounded-full bg-rose" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Monthly Habit Targets</CardTitle>
                <CardDescription>Progress against your monthly target days</CardDescription>
              </div>
              <Link href="/habits" className="text-xs font-medium text-rose hover:underline">
                Habits
              </Link>
            </CardHeader>
            <CardContent>
              {habits.length === 0 ? (
                <p className="text-xs text-text-muted">No active habits yet.</p>
              ) : (
                <div className="space-y-3">
                  {habits.map((h) => {
                    const doneCount = habitLogs.filter(
                      (l) => l.habit_id === h.id && l.completed && l.log_date.startsWith(selectedMonth)
                    ).length;
                    const target = Math.min(h.monthly_target, monthDaysCount);
                    const pct = target > 0 ? Math.min(100, Math.round((doneCount / target) * 100)) : 0;
                    return (
                      <div key={h.id} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-text">{h.name}</span>
                          <span className="text-text-muted">
                            {doneCount}/{target} days
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Important Dates</CardTitle>
                <CardDescription>Scheduled calendar events</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {monthEvents.length === 0 ? (
                <p className="text-xs text-text-muted">No events scheduled for this month.</p>
              ) : (
                <ul className="space-y-2">
                  {monthEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-text">{ev.title}</span>
                      <Badge variant="accent">{formatISTDate(ev.event_date, "d MMM")}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Monthly Review Form */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>
              Monthly Review — {formatISTDate(`${selectedMonth}-01`, "MMMM yyyy")}
            </CardTitle>
            <CardDescription>
              Reflect on completed goals, lessons learned, and your monthly productivity score.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveReview} className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <Label htmlFor="rev-completed">Goals Completed</Label>
              <Textarea
                id="rev-completed"
                value={reviewForm.goals_completed}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, goals_completed: e.target.value }))
                }
                placeholder="Which goals did you accomplish?"
              />
            </div>
            <div>
              <Label htmlFor="rev-uncompleted">Goals Not Completed</Label>
              <Textarea
                id="rev-uncompleted"
                value={reviewForm.goals_not_completed}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, goals_not_completed: e.target.value }))
                }
                placeholder="What slipped or shifted priority?"
              />
            </div>
            <div>
              <Label htmlFor="rev-progress">Progress Made</Label>
              <Textarea
                id="rev-progress"
                value={reviewForm.progress_made}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, progress_made: e.target.value }))
                }
                placeholder="Key milestones & steady wins..."
              />
            </div>
            <div>
              <Label htmlFor="rev-lessons">Important Achievements or Lessons</Label>
              <Textarea
                id="rev-lessons"
                value={reviewForm.achievements_lessons}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, achievements_lessons: e.target.value }))
                }
                placeholder="What stood out this month?"
              />
            </div>
            <div>
              <Label htmlFor="rev-improve">Areas Requiring Improvement</Label>
              <Textarea
                id="rev-improve"
                value={reviewForm.areas_for_improvement}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, areas_for_improvement: e.target.value }))
                }
                placeholder="Adjustments for next month..."
              />
            </div>
            <div>
              <Label htmlFor="rev-reflection">Overall Monthly Reflection</Label>
              <Textarea
                id="rev-reflection"
                value={reviewForm.overall_reflection}
                onChange={(e) =>
                  setReviewForm((f) => ({ ...f, overall_reflection: e.target.value }))
                }
                placeholder="How did this month feel overall?"
              />
            </div>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end md:col-span-2">
              <div className="w-full sm:max-w-xs">
                <Label htmlFor="rev-score">
                  Monthly Productivity Score (0–100, leave 0 to use auto {computedProductivityScore}%)
                </Label>
                <Input
                  id="rev-score"
                  type="number"
                  min={0}
                  max={100}
                  value={reviewForm.productivity_score}
                  onChange={(e) =>
                    setReviewForm((f) => ({
                      ...f,
                      productivity_score: Number(e.target.value) || 0,
                    }))
                  }
                />
              </div>
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save Monthly Review
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title={editingGoal ? "Edit Monthly Goal" : "New Monthly Goal"}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <Label htmlFor="mg-title">Goal Title</Label>
            <Input
              id="mg-title"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="mg-desc">Description</Label>
            <Textarea
              id="mg-desc"
              value={goalDesc}
              onChange={(e) => setGoalDesc(e.target.value)}
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mg-cat">Category</Label>
              <Input
                id="mg-cat"
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="mg-prog">Progress (%)</Label>
              <Input
                id="mg-prog"
                type="number"
                min={0}
                max={100}
                value={goalProgress}
                onChange={(e) => setGoalProgress(Number(e.target.value) || 0)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Goal</Button>
          </div>
        </form>
      </Modal>

      {/* Allocate Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Allocate Monthly Task"
      >
        <form onSubmit={handleAddMonthlyTask} className="space-y-4">
          <div>
            <Label htmlFor="mt-title">Task Title</Label>
            <Input
              id="mt-title"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="mt-due">Due Date (IST)</Label>
              <Input
                id="mt-due"
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="mt-pri">Priority</Label>
              <Select
                id="mt-pri"
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as "top" | "high" | "normal" | "low")
                }
              >
                <option value="top">Top Priority</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Allocate Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
