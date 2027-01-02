"use client";

import React, { useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Edit3,
  Flame,
  Plus,
  Star,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  combineISTDateTimeToISO,
  formatISTDate,
  formatISTTime,
  formatTimeSlot,
  getTodayIST,
  parseISTDate,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { CalendarEvent, Habit, HabitLog, Routine, Task, TaskPriority } from "@/types/database";

export function DailyClient({
  userId,
  initialDate,
  initialTasks,
  initialRoutines,
  initialHabits,
  initialHabitLogs,
  initialEvents,
}: {
  userId: string;
  initialDate: string;
  initialTasks: Task[];
  initialRoutines: Routine[];
  initialHabits: Habit[];
  initialHabitLogs: HabitLog[];
  initialEvents: CalendarEvent[];
}) {
  const { notify } = useToast();
  const [selectedDate, setSelectedDate] = useState(initialDate || getTodayIST());
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [routines] = useState<Routine[]>(initialRoutines);
  const [habits] = useState<Habit[]>(initialHabits);
  const [habitLogs, setHabitLogs] = useState<HabitLog[]>(initialHabitLogs);
  const [events] = useState<CalendarEvent[]>(initialEvents);

  // Task Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("normal");
  const [isPriority, setIsPriority] = useState(false);
  const [dueDate, setDueDate] = useState(selectedDate);
  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [saving, setSaving] = useState(false);

  const dayTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.scheduled_date === selectedDate || (!t.scheduled_date && t.due_date === selectedDate)
      ),
    [tasks, selectedDate]
  );

  const priorities = useMemo(
    () => dayTasks.filter((t) => t.is_priority || t.priority === "top"),
    [dayTasks]
  );

  const dayEvents = useMemo(
    () => events.filter((e) => e.event_date === selectedDate),
    [events, selectedDate]
  );

  const completedHabitsForDay = useMemo(
    () =>
      new Set(
        habitLogs
          .filter((l) => l.log_date === selectedDate && l.completed)
          .map((l) => l.habit_id)
      ),
    [habitLogs, selectedDate]
  );

  const timeBlocks = useMemo(() => {
    const items: {
      id: string;
      start: string;
      end: string;
      label: string;
      kind: "routine" | "task" | "event";
      done?: boolean;
    }[] = [];

    for (const r of routines) {
      items.push({
        id: `r-${r.id}`,
        start: r.time_slot_start.slice(0, 5),
        end: r.time_slot_end.slice(0, 5),
        label: r.title,
        kind: "routine",
      });
    }

    for (const t of dayTasks) {
      if (t.time_slot_start) {
        items.push({
          id: `t-${t.id}`,
          start: t.time_slot_start.slice(0, 5),
          end: (t.time_slot_end || t.time_slot_start).slice(0, 5),
          label: t.title,
          kind: "task",
          done: t.status === "completed",
        });
      }
    }

    for (const ev of dayEvents) {
      if (!ev.all_day && ev.start_at) {
        items.push({
          id: `e-${ev.id}`,
          start: formatISTTime(ev.start_at, "HH:mm"),
          end: ev.end_at ? formatISTTime(ev.end_at, "HH:mm") : formatISTTime(ev.start_at, "HH:mm"),
          label: ev.title,
          kind: "event",
        });
      }
    }

    return items.sort((a, b) => a.start.localeCompare(b.start));
  }, [routines, dayTasks, dayEvents]);

  const completionPct = useMemo(() => {
    const total = dayTasks.length + habits.length;
    if (total === 0) return 0;
    const done =
      dayTasks.filter((t) => t.status === "completed").length + completedHabitsForDay.size;
    return Math.round((done / total) * 100);
  }, [dayTasks, habits.length, completedHabitsForDay.size]);

  const openCreate = (priorityDefault = false) => {
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setPriority(priorityDefault ? "top" : "normal");
    setIsPriority(priorityDefault);
    setDueDate(selectedDate);
    setSlotStart("");
    setSlotEnd("");
    setReminderTime("");
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditingTask(t);
    setTitle(t.title);
    setDescription(t.description);
    setPriority(t.priority);
    setIsPriority(t.is_priority);
    setDueDate(t.due_date || selectedDate);
    setSlotStart(t.time_slot_start ? t.time_slot_start.slice(0, 5) : "");
    setSlotEnd(t.time_slot_end ? t.time_slot_end.slice(0, 5) : "");
    setReminderTime(t.reminder_at ? formatISTTime(t.reminder_at, "HH:mm") : "");
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify({ title: "Task title is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const targetDue = dueDate || selectedDate;
      const nextReminderAt = reminderTime
        ? combineISTDateTimeToISO(targetDue, reminderTime)
        : null;
      const resetTrigger =
        !editingTask || editingTask.reminder_at !== nextReminderAt;

      const payload = {
        user_id: userId,
        context: "daily" as const,
        title: title.trim(),
        description: description.trim(),
        priority,
        is_priority: isPriority || priority === "top",
        scheduled_date: selectedDate,
        due_date: targetDue,
        year_month: selectedDate.slice(0, 7),
        time_slot_start: slotStart ? `${slotStart}:00` : null,
        time_slot_end: slotEnd ? `${slotEnd}:00` : null,
        reminder_at: nextReminderAt,
        ...(resetTrigger ? { reminder_triggered_at: null } : {}),
      };

      if (editingTask) {
        const { data, error } = await supabase
          .from("tasks")
          .update(payload)
          .eq("id", editingTask.id)
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setTasks((prev) => prev.map((x) => (x.id === editingTask.id ? (data as Task) : x)));
        }
        notify({ title: "Task updated", type: "success" });
      } else {
        const { data, error } = await supabase
          .from("tasks")
          .insert({ ...payload, status: "todo" })
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setTasks((prev) => [data as Task, ...prev]);
        }
        notify({ title: "Task added", type: "success" });
      }
      setModalOpen(false);
    } catch (err) {
      notify({
        title: "Failed to save task",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleTask = async (task: Task) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = task.status === "completed" ? "todo" : "completed";
    const previous = tasks;
    setTasks(current => current.map(t => t.id === task.id ? { ...t, status: next, completed_at: next === "completed" ? new Date().toISOString() : null } : t));
    const { error } = await supabase.from("tasks").update({
      status: next,
      completed_at: next === "completed" ? new Date().toISOString() : null,
    }).eq("id", task.id);
    if (error) {
      setTasks(previous);
      notify({ title: "Task update failed", description: error.message, type: "error" });
    }
  };

  const deleteTask = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) {
      setTasks((prev) => prev.filter((t) => t.id !== id));
      notify({ title: "Task deleted", type: "info" });
    }
  };

  const toggleHabit = async (habit: Habit) => {
    const supabase = createClient();
    if (!supabase) return;
    const existing = habitLogs.find(l => l.habit_id === habit.id && l.log_date === selectedDate);
    if (existing) {
      const nextCompleted = !existing.completed;
      setHabitLogs(current => current.map(l => l.id === existing.id ? { ...l, completed: nextCompleted } : l));
      const { error } = await supabase.from("habit_logs").update({ completed: nextCompleted }).eq("id", existing.id);
      if (error) {
        setHabitLogs(current => current.map(l => l.id === existing.id ? existing : l));
        notify({ title: "Habit update failed", description: error.message, type: "error" });
      }
      return;
    }
    const tempId = `optimistic-${Date.now()}`;
    const optimistic = { id: tempId, user_id: userId, habit_id: habit.id, log_date: selectedDate, completed: true, created_at: new Date().toISOString() } as HabitLog;
    setHabitLogs(current => [...current, optimistic]);
    const { data, error } = await supabase.from("habit_logs")
      .insert({ user_id: userId, habit_id: habit.id, log_date: selectedDate, completed: true })
      .select("*").single();
    if (error) {
      setHabitLogs(current => current.filter(l => l.id !== tempId));
      notify({ title: "Habit update failed", description: error.message, type: "error" });
    } else if (data) {
      setHabitLogs(current => current.map(l => l.id === tempId ? data as HabitLog : l));
    }
  };

  const shiftDate = (delta: number) => {
    setSelectedDate(format(addDays(parseISTDate(selectedDate), delta), "yyyy-MM-dd"));
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Daily Planning</h1>
          <p className="text-xs text-text-muted">
            {formatISTDate(selectedDate, "EEEE, d MMMM yyyy")} (Asia/Kolkata)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shiftDate(-1)} aria-label="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="h-9 w-auto text-xs"
          />
          <Button variant="outline" size="icon" onClick={() => shiftDate(1)} aria-label="Next day">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button size="sm" onClick={() => openCreate(false)}>
            <Plus className="h-4 w-4" />
            Add Task
          </Button>
        </div>
      </div>

      {/* Daily Progress Summary */}
      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-text-muted">Daily Completion Summary</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-rose">
              {completionPct}% Complete
            </p>
            <p className="text-xs text-text-subtle">
              {dayTasks.filter((t) => t.status === "completed").length}/{dayTasks.length} tasks •{" "}
              {completedHabitsForDay.size}/{habits.length} habits • {dayEvents.length} events
            </p>
          </div>
          <div className="w-full max-w-sm">
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Priorities + Task List */}
        <div className="space-y-6 lg:col-span-7">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-rose" />
                  Daily Priorities
                </CardTitle>
                <CardDescription>Top focus items for today</CardDescription>
              </div>
              <Button size="sm" variant="secondary" onClick={() => openCreate(true)}>
                <Plus className="h-3.5 w-3.5" /> Priority
              </Button>
            </CardHeader>
            <CardContent>
              {priorities.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Mark tasks as top priority to keep your most meaningful work front and center.
                </p>
              ) : (
                <ul className="space-y-2">
                  {priorities.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft/40 px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(t)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {t.status === "completed" ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-rose" />
                        )}
                        <span
                          className={cn(
                            "truncate text-sm font-medium",
                            t.status === "completed" && "text-text-subtle line-through"
                          )}
                        >
                          {t.title}
                        </span>
                      </button>
                      <Button size="icon" variant="ghost" onClick={() => openEdit(t)}>
                        <Edit3 className="h-3.5 w-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Daily Task List</CardTitle>
                <CardDescription>Basic tasks, descriptions, deadlines &amp; time slots</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {dayTasks.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="No tasks for this day"
                  description="Add tasks with optional time blocks and deadlines."
                  action={
                    <Button size="sm" onClick={() => openCreate(false)}>
                      Add First Task
                    </Button>
                  }
                />
              ) : (
                <ul className="space-y-2.5">
                  {dayTasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface-elevated p-3.5"
                    >
                      <button
                        type="button"
                        onClick={() => toggleTask(t)}
                        className="mt-0.5 shrink-0 text-text-subtle hover:text-rose"
                        aria-label={`Toggle ${t.title}`}
                      >
                        {t.status === "completed" ? (
                          <CheckCircle2 className="h-5 w-5 text-success" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p
                            className={cn(
                              "text-sm font-medium text-text",
                              t.status === "completed" && "text-text-subtle line-through"
                            )}
                          >
                            {t.title}
                          </p>
                          {t.time_slot_start ? (
                            <Badge variant="muted">
                              {formatTimeSlot(t.time_slot_start)}
                              {t.time_slot_end ? ` – ${formatTimeSlot(t.time_slot_end)}` : ""}
                            </Badge>
                          ) : null}
                          {t.due_date ? (
                            <Badge variant="default">Due {formatISTDate(t.due_date, "d MMM")}</Badge>
                          ) : null}
                        </div>
                        {t.description ? (
                          <p className="mt-1 text-xs text-text-muted">{t.description}</p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(t)}>
                          <Edit3 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteTask(t.id)}
                          className="text-danger hover:bg-danger/10"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Time-block Schedule & Habits */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-rose" />
                  Time-Block Schedule &amp; Routine
                </CardTitle>
                <CardDescription>Routines, scheduled tasks &amp; timed events</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {timeBlocks.length === 0 ? (
                <p className="text-xs text-text-muted">
                  Assign time slots to tasks or create daily routines to structure your day.
                </p>
              ) : (
                <ol className="space-y-2">
                  {timeBlocks.map((block) => (
                    <li
                      key={block.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="shrink-0 rounded-lg bg-surface-muted px-2 py-1 text-[11px] font-semibold text-text-muted">
                          {formatTimeSlot(block.start)}
                        </span>
                        <span
                          className={cn(
                            "truncate text-sm font-medium",
                            block.done && "text-text-subtle line-through"
                          )}
                        >
                          {block.label}
                        </span>
                      </div>
                      <Badge
                        variant={
                          block.kind === "routine"
                            ? "muted"
                            : block.kind === "event"
                            ? "accent"
                            : "default"
                        }
                      >
                        {block.kind}
                      </Badge>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-rose" />
                  Daily Habit Check-In
                </CardTitle>
                <CardDescription>Tap to log for {formatISTDate(selectedDate, "d MMM")}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {habits.length === 0 ? (
                <p className="text-xs text-text-muted">No active habits configured yet.</p>
              ) : (
                <div className="space-y-2">
                  {habits.map((h) => {
                    const done = completedHabitsForDay.has(h.id);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => toggleHabit(h)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition-colors",
                          done
                            ? "border-success/30 bg-success/10"
                            : "border-border hover:bg-surface-elevated"
                        )}
                      >
                        <span className="text-sm font-medium text-text">{h.name}</span>
                        <Badge variant={done ? "success" : "default"}>
                          {done ? "Completed" : h.category}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add/Edit Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? "Edit Task" : "Add Daily Task"}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <Label htmlFor="dt-title">Title</Label>
            <Input
              id="dt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="dt-desc">Description</Label>
            <Textarea
              id="dt-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="dt-due">Deadline (IST)</Label>
              <Input
                id="dt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="dt-pri">Priority</Label>
              <Select
                id="dt-pri"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="top">Top Priority</option>
                <option value="high">High</option>
                <option value="normal">Normal</option>
                <option value="low">Low</option>
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={isPriority}
              onChange={(e) => setIsPriority(e.target.checked)}
              className="rounded border-border-strong accent-rose"
            />
            Pin to Daily Priorities
          </label>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="dt-start">Time Slot Start</Label>
              <Input
                id="dt-start"
                type="time"
                value={slotStart}
                onChange={(e) => setSlotStart(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="dt-end">Time Slot End</Label>
              <Input
                id="dt-end"
                type="time"
                value={slotEnd}
                onChange={(e) => setSlotEnd(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="dt-rem">Reminder Time (IST, optional)</Label>
            <Input
              id="dt-rem"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Task"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
