"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Check,
  Edit3,
  Flame,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatISTDate,
  get2027Months,
  getMonthDaysIST,
  getTodayIST,
  getWeekDatesIST,
} from "@/lib/datetime";
import { computeHabitStats } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Habit, HabitLog } from "@/types/database";

export function HabitsClient({
  userId,
  initialHabits,
  initialLogs,
}: {
  userId: string;
  initialHabits: Habit[];
  initialLogs: HabitLog[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const months2027 = useMemo(() => get2027Months(), []);
  const [selectedMonth, setSelectedMonth] = useState(
    todayIST.startsWith("2027-") ? todayIST.slice(0, 7) : "2027-01"
  );

  const [habits, setHabits] = useState<Habit[]>(initialHabits);
  const [logs, setLogs] = useState<HabitLog[]>(initialLogs);
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Wellness");
  const [monthlyTarget, setMonthlyTarget] = useState(25);
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    habits.forEach((h) => set.add(h.category));
    return Array.from(set);
  }, [habits]);

  const filteredHabits = useMemo(
    () =>
      habits.filter(
        (h) => categoryFilter === "All" || h.category === categoryFilter
      ),
    [habits, categoryFilter]
  );

  const monthDays = useMemo(() => getMonthDaysIST(selectedMonth), [selectedMonth]);
  const weekDates = useMemo(() => getWeekDatesIST(todayIST), [todayIST]);

  const weeklyReportData = useMemo(() => {
    return weekDates.map((d) => {
      const doneCount = logs.filter((l) => l.log_date === d && l.completed).length;
      return {
        day: formatISTDate(d, "EEE"),
        completed: doneCount,
      };
    });
  }, [weekDates, logs]);

  const monthlyReportData = useMemo(() => {
    return filteredHabits.map((h) => {
      const count = logs.filter(
        (l) => l.habit_id === h.id && l.completed && l.log_date.startsWith(selectedMonth)
      ).length;
      const pct =
        monthDays.length > 0 ? Math.round((count / monthDays.length) * 100) : 0;
      return {
        name: h.name.length > 14 ? `${h.name.slice(0, 14)}…` : h.name,
        rate: pct,
      };
    });
  }, [filteredHabits, logs, selectedMonth, monthDays.length]);

  const openModal = (habit?: Habit) => {
    if (habit) {
      setEditingHabit(habit);
      setName(habit.name);
      setCategory(habit.category);
      setMonthlyTarget(habit.monthly_target);
    } else {
      setEditingHabit(null);
      setName("");
      setCategory("Wellness");
      setMonthlyTarget(25);
    }
    setModalOpen(true);
  };

  const handleSaveHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify({ title: "Habit name is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    const payload = {
      user_id: userId,
      name: name.trim(),
      category: category.trim() || "Wellness",
      monthly_target: Math.max(1, Math.min(31, monthlyTarget)),
    };
    const previous = habits;
    const tempId = `optimistic-${Date.now()}`;
    const optimistic: Habit = {
      id: editingHabit?.id ?? tempId,
      ...payload,
      color: editingHabit?.color ?? "#d98eae",
      is_archived: false,
      created_at: editingHabit?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (editingHabit) {
      setHabits(current => current.map(h => h.id === editingHabit.id ? optimistic : h));
    } else {
      setHabits(current => [...current, optimistic]);
    }
    setModalOpen(false);
    try {
      const query = editingHabit
        ? supabase.from("habits").update(payload).eq("id", editingHabit.id)
        : supabase.from("habits").insert(payload);
      const { data, error } = await query.select("*").single();
      if (error) throw error;
      if (data) setHabits(current => editingHabit
        ? current.map(h => h.id === editingHabit.id ? data as Habit : h)
        : current.map(h => h.id === tempId ? data as Habit : h));
      notify({ title: editingHabit ? "Habit updated" : "Habit created", type: "success" });
    } catch (err) {
      setHabits(previous);
      setModalOpen(true);
      notify({
        title: "Could not save habit",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  // Archive instead of deleting: history and habit logs remain intact.
  const deleteHabit = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const previous = habits;
    setHabits(current => current.filter(h => h.id !== id));
    const { error } = await supabase.from("habits").update({ is_archived: true }).eq("id", id);
    if (error) {
      setHabits(previous);
      notify({ title: "Could not archive habit", description: error.message, type: "error" });
      return;
    }
    notify({ title: "Habit archived; its history is preserved", type: "info" });
  };

  const toggleLog = async (habitId: string, dateStr: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const existing = logs.find(l => l.habit_id === habitId && l.log_date === dateStr);
    if (existing) {
      const nextCompleted = !existing.completed;
      setLogs(current => current.map(l => l.id === existing.id ? { ...l, completed: nextCompleted } : l));
      const { error } = await supabase.from("habit_logs").update({ completed: nextCompleted }).eq("id", existing.id);
      if (error) {
        setLogs(current => current.map(l => l.id === existing.id ? existing : l));
        notify({ title: "Could not update habit", description: error.message, type: "error" });
      }
      return;
    }

    const tempId = `optimistic-${Date.now()}`;
    const optimistic = {
      id: tempId, user_id: userId, habit_id: habitId, log_date: dateStr,
      completed: true, created_at: new Date().toISOString(),
    } as HabitLog;
    setLogs(current => [...current, optimistic]);
    const { data, error } = await supabase
      .from("habit_logs")
      .insert({ user_id: userId, habit_id: habitId, log_date: dateStr, completed: true })
      .select("*")
      .single();
    if (error) {
      setLogs(current => current.filter(l => l.id !== tempId));
      notify({ title: "Could not log habit", description: error.message, type: "error" });
    } else if (data) {
      setLogs(current => current.map(l => l.id === tempId ? data as HabitLog : l));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Habit Tracker</h1>
          <p className="text-xs text-text-muted">
            Build consistent routines across 2027 with streaks, reports, and visual calendars.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="w-44"
            aria-label="Select month"
          >
            {months2027.map((m) => (
              <option key={m.yearMonth} value={m.yearMonth}>
                {m.label}
              </option>
            ))}
          </Select>
          <Button size="sm" onClick={() => openModal()}>
            <Plus className="h-4 w-4" />
            New Habit
          </Button>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              categoryFilter === cat
                ? "border-accent bg-accent-soft text-rose"
                : "border-border bg-surface text-text-muted hover:text-text"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredHabits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits yet"
          description="Create custom habits across Wellness, PhD, Study, or Personal categories."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Create First Habit
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredHabits.map((habit) => {
            const habitLogsForHabit = logs.filter((l) => l.habit_id === habit.id);
            const logDates = new Set(habitLogsForHabit.filter((l) => l.completed).map((l) => l.log_date));
            const stats = computeHabitStats(habitLogsForHabit, todayIST, 30);
            const doneToday = logDates.has(todayIST);
            const monthDone = monthDays.filter((d) => logDates.has(d)).length;
            const monthPct = Math.round((monthDone / monthDays.length) * 100);

            return (
              <Card key={habit.id} className="space-y-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-serif text-xl font-semibold text-text">{habit.name}</h3>
                      <Badge variant="accent">{habit.category}</Badge>
                      <Badge variant="muted">Target: {habit.monthly_target}/mo</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="h-3.5 w-3.5 text-rose" />
                        Current streak: <strong>{stats.currentStreak}d</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Award className="h-3.5 w-3.5 text-rose" />
                        Longest streak: <strong>{stats.longestStreak}d</strong>
                      </span>
                      <span>
                        30-day rate: <strong>{stats.completionRate}%</strong>
                      </span>
                      <span>
                        Month: <strong>{monthDone}/{monthDays.length}</strong> ({monthPct}%)
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={doneToday ? "secondary" : "primary"}
                      onClick={() => toggleLog(habit.id, todayIST)}
                    >
                      <Check className="h-4 w-4" />
                      {doneToday ? "Done Today" : "Mark Today"}
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => openModal(habit)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteHabit(habit.id)}
                      title="Archive habit and preserve its history"
                      aria-label={`Archive ${habit.name}; preserve its history`}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Visual Habit Calendar for Selected Month */}
                <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-11 md:grid-cols-16 lg:flex lg:flex-wrap">
                  {monthDays.map((d) => {
                    const checked = logDates.has(d);
                    const isToday = d === todayIST;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => toggleLog(habit.id, d)}
                        title={formatISTDate(d, "EEE, d MMM yyyy")}
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-lg border text-[11px] font-medium transition-all",
                          checked
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border bg-surface-elevated text-text-muted hover:border-border-strong",
                          isToday && !checked && "border-rose text-rose"
                        )}
                      >
                        {Number(d.slice(8, 10))}
                      </button>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Weekly & Monthly Reports */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Weekly Habit Report</CardTitle>
              <CardDescription>Total completions per day this week (IST)</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyReportData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                  <Tooltip />
                  <Bar dataKey="completed" fill="var(--accent)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Monthly Completion Rate (%)</CardTitle>
              <CardDescription>{formatISTDate(`${selectedMonth}-01`, "MMMM yyyy")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {monthlyReportData.length === 0 ? (
              <p className="text-xs text-text-muted">Add habits to view monthly completion charts.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlyReportData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                    <Tooltip />
                    <Bar dataKey="rate" fill="var(--rose)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Habit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingHabit ? "Edit Habit" : "Create Custom Habit"}
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          <div>
            <Label htmlFor="hb-name">Habit Name</Label>
            <Input
              id="hb-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Morning deep work / 2L water / Read 20 pages"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="hb-cat">Category</Label>
              <Input
                id="hb-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Wellness"
              />
            </div>
            <div>
              <Label htmlFor="hb-target">Monthly Target (Days)</Label>
              <Input
                id="hb-target"
                type="number"
                min={1}
                max={31}
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(Number(e.target.value) || 25)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Habit"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
