"use client";

import React, { useMemo, useState } from "react";
import { Archive, Edit3, Plus, Target, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, get2027Months } from "@/lib/datetime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import type { CalendarEvent, Goal, YearArchive } from "@/types/database";

export function YearlyClient({
  userId,
  initialGoals,
  initialEvents,
  initialArchive,
}: {
  userId: string;
  initialGoals: Goal[];
  initialEvents: CalendarEvent[];
  initialArchive: YearArchive | null;
}) {
  const { notify } = useToast();
  const [goals, setGoals] = useState<Goal[]>(initialGoals);
  const [events] = useState<CalendarEvent[]>(initialEvents);
  const [archive, setArchive] = useState<YearArchive | null>(initialArchive);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [scope, setScope] = useState<"yearly" | "quarterly" | "monthly">("yearly");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Personal");
  const [quarter, setQuarter] = useState<number>(1);
  const [yearMonth, setYearMonth] = useState("2027-01");
  const [progress, setProgress] = useState(0);

  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveNote, setArchiveNote] = useState(initialArchive?.summary_note || "");

  const months = useMemo(() => get2027Months(), []);
  const yearlyGoals = useMemo(() => goals.filter((g) => g.scope === "yearly"), [goals]);
  const quarterlyGoals = useMemo(() => goals.filter((g) => g.scope === "quarterly"), [goals]);
  const monthlyGoals = useMemo(() => goals.filter((g) => g.scope === "monthly"), [goals]);

  const annualProgress = useMemo(() => {
    const all = [...yearlyGoals, ...quarterlyGoals, ...monthlyGoals];
    if (all.length === 0) return 0;
    return Math.round(all.reduce((s, g) => s + g.progress, 0) / all.length);
  }, [yearlyGoals, quarterlyGoals, monthlyGoals]);

  const openModal = (defaultScope: "yearly" | "quarterly" | "monthly", g?: Goal) => {
    if (g) {
      setEditingGoal(g);
      setScope(g.scope === "self_development" ? "yearly" : g.scope);
      setTitle(g.title);
      setDescription(g.description);
      setCategory(g.category);
      setQuarter(g.quarter || 1);
      setYearMonth(g.year_month || "2027-01");
      setProgress(g.progress);
    } else {
      setEditingGoal(null);
      setScope(defaultScope);
      setTitle("");
      setDescription("");
      setCategory("Personal");
      setQuarter(1);
      setYearMonth("2027-01");
      setProgress(0);
    }
    setModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      scope,
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || "Personal",
      quarter: scope === "quarterly" ? quarter : null,
      year_month: scope === "monthly" ? yearMonth : null,
      progress: Math.max(0, Math.min(100, progress)),
      status: progress >= 100 ? ("completed" as const) : ("active" as const),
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
        notify({ title: "2027 goal updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase.from("goals").insert(payload).select("*").single();
      if (!error && data) {
        setGoals((prev) => [data as Goal, ...prev]);
        notify({ title: "2027 goal added", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const deleteGoal = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("goals").delete().eq("id", id);
    if (!error) setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const handleArchive2027 = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    const nextArchived = !(archive?.is_archived ?? false);
    const { data, error } = await supabase
      .from("year_archives")
      .upsert(
        {
          user_id: userId,
          year: 2027,
          is_archived: nextArchived,
          archived_at: nextArchived ? new Date().toISOString() : null,
          summary_note: archiveNote.trim(),
        },
        { onConflict: "user_id,year" }
      )
      .select("*")
      .single();

    if (error) {
      notify({ title: "Archive update failed", description: error.message, type: "error" });
      return;
    }
    if (data) setArchive(data as YearArchive);
    setArchiveModalOpen(false);
    notify({
      title: nextArchived ? "2027 archived cleanly" : "2027 archive reopened",
      description: "All 2027 records remain preserved. No 2028 planner was auto-created.",
      type: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-3xl font-semibold text-text">2027 Yearly Overview</h1>
            {archive?.is_archived ? <Badge variant="warning">Archived</Badge> : null}
          </div>
          <p className="text-xs text-text-muted">
            January 1, 2027 – December 31, 2027 • Yearly goals, quarterly milestones &amp; targets.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => openModal("yearly")}>
            <Plus className="h-4 w-4" />
            Add 2027 Goal
          </Button>
          <Button size="sm" variant="outline" onClick={() => setArchiveModalOpen(true)}>
            <Archive className="h-4 w-4" />
            {archive?.is_archived ? "Manage 2027 Archive" : "Archive 2027"}
          </Button>
        </div>
      </div>

      {/* Annual Progress Banner */}
      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-text-muted">Annual Goal Progress</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-rose">{annualProgress}%</p>
            <p className="text-xs text-text-subtle">
              {yearlyGoals.length} yearly goals • {quarterlyGoals.length} quarterly milestones •{" "}
              {monthlyGoals.length} monthly targets
            </p>
          </div>
          <div className="w-full max-w-md">
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${annualProgress}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Yearly Goals */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-rose" />
              2027 Yearly Goals
            </CardTitle>
            <CardDescription>Overarching priorities for the year</CardDescription>
          </div>
          <Button size="sm" variant="secondary" onClick={() => openModal("yearly")}>
            <Plus className="h-3.5 w-3.5" /> Add
          </Button>
        </CardHeader>
        <CardContent>
          {yearlyGoals.length === 0 ? (
            <p className="text-xs text-text-muted">No yearly goals defined yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {yearlyGoals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl border border-border bg-surface-elevated p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-text">{g.title}</p>
                        <Badge variant="accent">{g.category}</Badge>
                      </div>
                      {g.description ? (
                        <p className="mt-1 text-xs text-text-muted">{g.description}</p>
                      ) : null}
                    </div>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => openModal("yearly", g)}>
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
                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${g.progress}%` }} />
                    </div>
                    <span className="text-xs font-medium text-text-muted">{g.progress}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quarterly Milestones */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((q) => {
          const qItems = quarterlyGoals.filter((g) => g.quarter === q);
          return (
            <Card key={q}>
              <CardHeader>
                <div>
                  <CardTitle>Q{q} 2027</CardTitle>
                  <CardDescription>
                    {q === 1
                      ? "Jan – Mar"
                      : q === 2
                      ? "Apr – Jun"
                      : q === 3
                      ? "Jul – Sep"
                      : "Oct – Dec"}
                  </CardDescription>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    openModal("quarterly");
                    setQuarter(q);
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent>
                {qItems.length === 0 ? (
                  <p className="text-xs text-text-muted">No Q{q} milestones yet.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {qItems.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-xl border border-border bg-surface-elevated p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openModal("quarterly", item)}
                            className="truncate text-left text-xs font-semibold text-text hover:text-rose"
                          >
                            {item.title}
                          </button>
                          <span className="text-[11px] text-text-muted">{item.progress}%</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${item.progress}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Important 2027 Events */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>2027 Important Events</CardTitle>
            <CardDescription>Key dates scheduled across the year</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {events.filter((e) => e.event_date.startsWith("2027-")).length === 0 ? (
            <p className="text-xs text-text-muted">No 2027 events scheduled yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {events
                .filter((e) => e.event_date.startsWith("2027-"))
                .slice(0, 12)
                .map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-text">{ev.title}</span>
                    <Badge variant="muted">{formatISTDate(ev.event_date, "d MMM")}</Badge>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? "Edit 2027 Goal" : "Add 2027 Goal"}
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <Label htmlFor="yg-scope">Scope</Label>
            <Select
              id="yg-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as "yearly" | "quarterly" | "monthly")}
            >
              <option value="yearly">Yearly 2027 Goal</option>
              <option value="quarterly">Quarterly Milestone</option>
              <option value="monthly">Monthly Target</option>
            </Select>
          </div>
          {scope === "quarterly" ? (
            <div>
              <Label htmlFor="yg-q">Quarter</Label>
              <Select
                id="yg-q"
                value={quarter}
                onChange={(e) => setQuarter(Number(e.target.value))}
              >
                <option value={1}>Q1 (Jan – Mar 2027)</option>
                <option value={2}>Q2 (Apr – Jun 2027)</option>
                <option value={3}>Q3 (Jul – Sep 2027)</option>
                <option value={4}>Q4 (Oct – Dec 2027)</option>
              </Select>
            </div>
          ) : null}
          {scope === "monthly" ? (
            <div>
              <Label htmlFor="yg-m">Month</Label>
              <Select
                id="yg-m"
                value={yearMonth}
                onChange={(e) => setYearMonth(e.target.value)}
              >
                {months.map((m) => (
                  <option key={m.yearMonth} value={m.yearMonth}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div>
            <Label htmlFor="yg-title">Title</Label>
            <Input
              id="yg-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="yg-desc">Description</Label>
            <Textarea
              id="yg-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="yg-cat">Category</Label>
              <Input
                id="yg-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="yg-prog">Progress (%)</Label>
              <Input
                id="yg-prog"
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value) || 0)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Goal</Button>
          </div>
        </form>
      </Modal>

      {/* Archive 2027 Modal */}
      <Modal
        open={archiveModalOpen}
        onClose={() => setArchiveModalOpen(false)}
        title="Archive 2027 Planner"
        description="Preserves all 2027 records cleanly without automatically creating a 2028 planner."
      >
        <form onSubmit={handleArchive2027} className="space-y-4">
          <div>
            <Label htmlFor="arch-note">2027 Closing Note</Label>
            <Textarea
              id="arch-note"
              value={archiveNote}
              onChange={(e) => setArchiveNote(e.target.value)}
              placeholder="Summarize your 2027 chapter..."
              rows={4}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setArchiveModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={archive?.is_archived ? "outline" : "primary"}>
              {archive?.is_archived ? "Reopen 2027" : "Confirm Archive 2027"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
