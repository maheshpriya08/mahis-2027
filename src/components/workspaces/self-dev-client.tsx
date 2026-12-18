"use client";

import React, { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Compass, Plus, Target, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  Goal,
  SelfDevCategory,
  SelfDevLog,
  SelfDevTracker,
} from "@/types/database";

export function SelfDevClient({
  userId,
  initialCategories,
  initialGoals,
  initialTrackers,
  initialLogs,
}: {
  userId: string;
  initialCategories: SelfDevCategory[];
  initialGoals: Goal[];
  initialTrackers: SelfDevTracker[];
  initialLogs: SelfDevLog[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();

  const [categories, setCategories] = useState<SelfDevCategory[]>(initialCategories);
  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [trackers, setTrackers] = useState<SelfDevTracker[]>(initialTrackers);
  const [logs, setLogs] = useState<SelfDevLog[]>(initialLogs);

  // Modals
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalCat, setGoalCat] = useState("");
  const [goalProgress, setGoalProgress] = useState(0);

  const [trackerModalOpen, setTrackerModalOpen] = useState(false);
  const [trackerTitle, setTrackerTitle] = useState("");
  const [trackerUnit, setTrackerUnit] = useState("minutes");
  const [trackerTarget, setTrackerTarget] = useState(60);
  const [trackerCatId, setTrackerCatId] = useState("");

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedTrackerId, setSelectedTrackerId] = useState("");
  const [logDate, setLogDate] = useState(todayIST);
  const [logValue, setLogValue] = useState(0);
  const [logNote, setLogNote] = useState("");

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("self_dev_categories")
      .insert({ user_id: userId, name: catName.trim(), description: catDesc.trim() })
      .select("*")
      .single();
    if (!error && data) {
      setCategories((prev) => [...prev, data as SelfDevCategory]);
      setCatName("");
      setCatDesc("");
      setCatModalOpen(false);
      notify({ title: "Category added", type: "success" });
    }
  };

  const deleteCategory = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("self_dev_categories").delete().eq("id", id);
    if (!error) setCategories((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("goals")
      .insert({
        user_id: userId,
        scope: "self_development",
        title: goalTitle.trim(),
        category: goalCat.trim() || "Personal Growth",
        progress: Math.max(0, Math.min(100, goalProgress)),
        status: goalProgress >= 100 ? "completed" : "active",
      })
      .select("*")
      .single();
    if (!error && data) {
      setGoals((prev) => [data as Goal, ...prev]);
      setGoalTitle("");
      setGoalProgress(0);
      setGoalModalOpen(false);
      notify({ title: "Self-development goal added", type: "success" });
    }
  };

  const updateGoalProgress = async (g: Goal, nextProgress: number) => {
    const supabase = createClient();
    if (!supabase) return;
    const clamped = Math.max(0, Math.min(100, nextProgress));
    const { error } = await supabase
      .from("goals")
      .update({ progress: clamped, status: clamped >= 100 ? "completed" : "active" })
      .eq("id", g.id);
    if (!error) {
      setGoals((prev) => prev.map((x) => (x.id === g.id ? { ...x, progress: clamped } : x)));
    }
  };

  const deleteGoal = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (!error) setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const handleAddTracker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackerTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("self_dev_trackers")
      .insert({
        user_id: userId,
        category_id: trackerCatId || null,
        title: trackerTitle.trim(),
        unit: trackerUnit.trim() || "points",
        target_value: Number(trackerTarget) || 100,
      })
      .select("*")
      .single();
    if (!error && data) {
      setTrackers((prev) => [...prev, data as SelfDevTracker]);
      setTrackerTitle("");
      setTrackerModalOpen(false);
      notify({ title: "Custom tracker created", type: "success" });
    }
  };

  const deleteTracker = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("self_dev_trackers").delete().eq("id", id);
    if (!error) {
      setTrackers((prev) => prev.filter((t) => t.id !== id));
      setLogs((prev) => prev.filter((l) => l.tracker_id !== id));
    }
  };

  const handleRecordLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrackerId) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("self_dev_logs")
      .insert({
        user_id: userId,
        tracker_id: selectedTrackerId,
        log_date: logDate,
        value: Number(logValue) || 0,
        note: logNote.trim(),
      })
      .select("*")
      .single();
    if (!error && data) {
      setLogs((prev) => [...prev, data as SelfDevLog]);
      setLogNote("");
      setLogModalOpen(false);
      notify({ title: "Progress logged", type: "success" });
    }
  };

  const chartData = useMemo(() => {
    const sorted = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date));
    return sorted.map((l) => ({
      date: formatISTDate(l.log_date, "d MMM"),
      value: Number(l.value),
    }));
  }, [logs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Self-Development</h1>
          <p className="text-xs text-text-muted">
            Define your own categories, personal growth goals, and custom progress trackers.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setCatModalOpen(true)}>
            <Plus className="h-4 w-4" /> Category
          </Button>
          <Button size="sm" variant="outline" onClick={() => setGoalModalOpen(true)}>
            <Plus className="h-4 w-4" /> Goal
          </Button>
          <Button size="sm" onClick={() => setTrackerModalOpen(true)}>
            <Plus className="h-4 w-4" /> Custom Tracker
          </Button>
        </div>
      </div>

      {/* Custom Categories */}
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <Badge key={c.id} variant="accent" className="py-1">
            {c.name}
            <button
              type="button"
              onClick={() => deleteCategory(c.id)}
              className="ml-1 text-danger"
              aria-label={`Delete ${c.name}`}
            >
              ×
            </button>
          </Badge>
        ))}
      </div>

      {/* Goals */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-rose" />
              Personal Development Goals
            </CardTitle>
            <CardDescription>Flexible goals tailored to your own framework</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {goals.length === 0 ? (
            <p className="text-xs text-text-muted">No personal development goals yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-xl border border-border bg-surface-elevated p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-text">{g.title}</span>
                      <Badge variant="muted">{g.category}</Badge>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteGoal(g.id)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={g.progress}
                      onChange={(e) => updateGoalProgress(g, Number(e.target.value))}
                      className="flex-1 accent-rose"
                    />
                    <span className="w-10 text-right text-xs font-medium text-text-muted">
                      {g.progress}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Custom Trackers */}
      {trackers.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No custom trackers configured"
          description="Create custom trackers (e.g., Meditation minutes, Public speaking reps, Journaling streak) and log progress over time."
          action={
            <Button size="sm" onClick={() => setTrackerModalOpen(true)}>
              Create Custom Tracker
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {trackers.map((tr) => {
            const trLogs = logs.filter((l) => l.tracker_id === tr.id);
            const totalVal = trLogs.reduce((s, l) => s + Number(l.value), 0);
            return (
              <Card key={tr.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{tr.title}</CardTitle>
                    <CardDescription>
                      Target: {tr.target_value} {tr.unit}
                    </CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setSelectedTrackerId(tr.id);
                        setLogModalOpen(true);
                      }}
                    >
                      Log Progress
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteTracker(tr.id)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="font-serif text-2xl font-semibold text-rose">
                    {totalVal} {tr.unit}
                  </p>
                  <p className="text-xs text-text-subtle">{trLogs.length} entries recorded</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Progress Over Time Chart */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Progress Over Time</CardTitle>
            <CardDescription>Logged values across your custom trackers</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <p className="text-xs text-text-muted">Record progress entries to visualize trends.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="value"
                    stroke="var(--rose)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Modals */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title="New Category">
        <form onSubmit={handleAddCategory} className="space-y-4">
          <div>
            <Label htmlFor="sd-cat-name">Category Name</Label>
            <Input
              id="sd-cat-name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Mindfulness, Communication, Career..."
              required
            />
          </div>
          <div>
            <Label htmlFor="sd-cat-desc">Description</Label>
            <Textarea
              id="sd-cat-desc"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Category</Button>
          </div>
        </form>
      </Modal>

      <Modal open={goalModalOpen} onClose={() => setGoalModalOpen(false)} title="New Personal Goal">
        <form onSubmit={handleAddGoal} className="space-y-4">
          <div>
            <Label htmlFor="sd-g-title">Goal Title</Label>
            <Input
              id="sd-g-title"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sd-g-cat">Category</Label>
              <Input
                id="sd-g-cat"
                value={goalCat}
                onChange={(e) => setGoalCat(e.target.value)}
                placeholder={categories[0]?.name || "Growth"}
              />
            </div>
            <div>
              <Label htmlFor="sd-g-prog">Initial Progress (%)</Label>
              <Input
                id="sd-g-prog"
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
            <Button type="submit">Add Goal</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={trackerModalOpen}
        onClose={() => setTrackerModalOpen(false)}
        title="New Custom Tracker"
      >
        <form onSubmit={handleAddTracker} className="space-y-4">
          <div>
            <Label htmlFor="sd-t-title">Tracker Title</Label>
            <Input
              id="sd-t-title"
              value={trackerTitle}
              onChange={(e) => setTrackerTitle(e.target.value)}
              placeholder="Meditation / Skill Practice"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sd-t-unit">Unit</Label>
              <Input
                id="sd-t-unit"
                value={trackerUnit}
                onChange={(e) => setTrackerUnit(e.target.value)}
                placeholder="minutes, sessions, pages"
              />
            </div>
            <div>
              <Label htmlFor="sd-t-target">Target Value</Label>
              <Input
                id="sd-t-target"
                type="number"
                value={trackerTarget}
                onChange={(e) => setTrackerTarget(Number(e.target.value) || 100)}
              />
            </div>
          </div>
          {categories.length > 0 ? (
            <div>
              <Label htmlFor="sd-t-cat">Category (optional)</Label>
              <Select
                id="sd-t-cat"
                value={trackerCatId}
                onChange={(e) => setTrackerCatId(e.target.value)}
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTrackerModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Tracker</Button>
          </div>
        </form>
      </Modal>

      <Modal open={logModalOpen} onClose={() => setLogModalOpen(false)} title="Record Progress">
        <form onSubmit={handleRecordLog} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="sd-l-date">Date (IST)</Label>
              <Input
                id="sd-l-date"
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="sd-l-val">Value</Label>
              <Input
                id="sd-l-val"
                type="number"
                step="0.1"
                value={logValue}
                onChange={(e) => setLogValue(Number(e.target.value) || 0)}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="sd-l-note">Note</Label>
            <Textarea
              id="sd-l-note"
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setLogModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
