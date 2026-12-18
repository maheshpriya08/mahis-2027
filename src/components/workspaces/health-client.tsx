"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Droplets, Footprints, Moon, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import type { HealthLog } from "@/types/database";

export function HealthClient({
  userId,
  initialLogs,
}: {
  userId: string;
  initialLogs: HealthLog[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [logs, setLogs] = useState<HealthLog[]>(initialLogs);
  const [selectedDate, setSelectedDate] = useState(todayIST);

  const existing = useMemo(
    () => logs.find((l) => l.log_date === selectedDate) || null,
    [logs, selectedDate]
  );

  const [steps, setSteps] = useState(existing?.steps ?? 0);
  const [waterMl, setWaterMl] = useState(existing?.water_ml ?? 0);
  const [sleepHours, setSleepHours] = useState(existing?.sleep_hours ?? 0);
  const [exerciseMinutes, setExerciseMinutes] = useState(existing?.exercise_minutes ?? 0);
  const [exerciseType, setExerciseType] = useState(existing?.exercise_type ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [saving, setSaving] = useState(false);

  const handleDateChange = (dateStr: string) => {
    setSelectedDate(dateStr);
    const found = logs.find((l) => l.log_date === dateStr);
    setSteps(found?.steps ?? 0);
    setWaterMl(found?.water_ml ?? 0);
    setSleepHours(found?.sleep_hours ?? 0);
    setExerciseMinutes(found?.exercise_minutes ?? 0);
    setExerciseType(found?.exercise_type ?? "");
    setNotes(found?.notes ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("health_logs")
        .upsert(
          {
            user_id: userId,
            log_date: selectedDate,
            steps: Math.max(0, Number(steps) || 0),
            water_ml: Math.max(0, Number(waterMl) || 0),
            sleep_hours: Math.max(0, Math.min(24, Number(sleepHours) || 0)),
            exercise_minutes: Math.max(0, Number(exerciseMinutes) || 0),
            exercise_type: exerciseType.trim(),
            notes: notes.trim(),
          },
          { onConflict: "user_id,log_date" }
        )
        .select("*")
        .single();

      if (error) throw error;
      if (data) {
        const saved = data as HealthLog;
        setLogs((prev) => {
          const exists = prev.some((l) => l.log_date === selectedDate);
          const updated = exists
            ? prev.map((l) => (l.log_date === selectedDate ? saved : l))
            : [...prev, saved];
          return updated.sort((a, b) => a.log_date.localeCompare(b.log_date));
        });
      }
      notify({ title: "Health log saved", type: "success" });
    } catch (err) {
      notify({
        title: "Could not save health log",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const currentMonth = selectedDate.slice(0, 7);
  const monthLogs = useMemo(
    () =>
      logs
        .filter((l) => l.log_date.startsWith(currentMonth))
        .sort((a, b) => a.log_date.localeCompare(b.log_date)),
    [logs, currentMonth]
  );

  const chartData = useMemo(
    () =>
      monthLogs.map((l) => ({
        day: formatISTDate(l.log_date, "d MMM"),
        steps: l.steps,
        waterLiters: Number((l.water_ml / 1000).toFixed(2)),
        sleep: Number(l.sleep_hours),
        exercise: l.exercise_minutes,
      })),
    [monthLogs]
  );

  const monthlyAverages = useMemo(() => {
    if (monthLogs.length === 0) {
      return { steps: 0, waterMl: 0, sleep: 0, exercise: 0 };
    }
    const n = monthLogs.length;
    return {
      steps: Math.round(monthLogs.reduce((s, l) => s + l.steps, 0) / n),
      waterMl: Math.round(monthLogs.reduce((s, l) => s + l.water_ml, 0) / n),
      sleep: Number((monthLogs.reduce((s, l) => s + Number(l.sleep_hours), 0) / n).toFixed(1)),
      exercise: Math.round(monthLogs.reduce((s, l) => s + l.exercise_minutes, 0) / n),
    };
  }, [monthLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Health &amp; Fitness</h1>
          <p className="text-xs text-text-muted">
            Daily steps, water intake, sleep, and exercise with daily &amp; monthly visuals.
          </p>
        </div>
        <Input
          type="date"
          value={selectedDate}
          onChange={(e) => e.target.value && handleDateChange(e.target.value)}
          className="w-auto"
          aria-label="Select date"
        />
      </div>

      {/* Monthly Averages */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Footprints className="h-4 w-4 text-rose" /> Avg Steps
          </div>
          <p className="mt-1 font-serif text-2xl font-semibold text-text">
            {monthlyAverages.steps.toLocaleString()}
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Droplets className="h-4 w-4 text-rose" /> Avg Water
          </div>
          <p className="mt-1 font-serif text-2xl font-semibold text-text">
            {monthlyAverages.waterMl} ml
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Moon className="h-4 w-4 text-rose" /> Avg Sleep
          </div>
          <p className="mt-1 font-serif text-2xl font-semibold text-text">
            {monthlyAverages.sleep} hrs
          </p>
        </Card>
        <Card>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Activity className="h-4 w-4 text-rose" /> Avg Exercise
          </div>
          <p className="mt-1 font-serif text-2xl font-semibold text-text">
            {monthlyAverages.exercise} min
          </p>
        </Card>
      </div>

      {/* Daily Entry Form */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Log for {formatISTDate(selectedDate, "EEEE, d MMMM yyyy")}</CardTitle>
            <CardDescription>Quick daily metrics entry (IST)</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <Label htmlFor="h-steps">Daily Steps</Label>
              <Input
                id="h-steps"
                type="number"
                min={0}
                value={steps}
                onChange={(e) => setSteps(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="h-water">Water Intake (ml)</Label>
              <Input
                id="h-water"
                type="number"
                min={0}
                step={100}
                value={waterMl}
                onChange={(e) => setWaterMl(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="h-sleep">Sleep (hours)</Label>
              <Input
                id="h-sleep"
                type="number"
                min={0}
                max={24}
                step={0.5}
                value={sleepHours}
                onChange={(e) => setSleepHours(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="h-ex-min">Exercise (minutes)</Label>
              <Input
                id="h-ex-min"
                type="number"
                min={0}
                value={exerciseMinutes}
                onChange={(e) => setExerciseMinutes(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="h-ex-type">Exercise Type</Label>
              <Input
                id="h-ex-type"
                value={exerciseType}
                onChange={(e) => setExerciseType(e.target.value)}
                placeholder="Walk, Yoga, Strength..."
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <Label htmlFor="h-notes">Notes</Label>
              <Textarea
                id="h-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
            </div>
            <div className="flex items-end justify-end">
              <Button type="submit" disabled={saving} className="w-full">
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Log"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Visualizations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Monthly Steps</CardTitle>
              <CardDescription>{formatISTDate(`${currentMonth}-01`, "MMMM yyyy")}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="text-xs text-text-muted">Log daily steps to see your monthly trend.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <Tooltip />
                    <Bar dataKey="steps" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Sleep &amp; Hydration</CardTitle>
              <CardDescription>Hours of sleep &amp; liters of water</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="text-xs text-text-muted">Log sleep and water to view trends.</p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="sleep"
                      stroke="var(--rose)"
                      fill="var(--accent-soft)"
                    />
                    <Area
                      type="monotone"
                      dataKey="waterLiters"
                      stroke="var(--success)"
                      fill="transparent"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
