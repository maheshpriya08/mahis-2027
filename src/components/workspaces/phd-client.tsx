"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Circle, Edit3, GraduationCap, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Task, TaskStatus } from "@/types/database";

export function PhdClient({
  userId,
  initialTasks,
}: {
  userId: string;
  initialTasks: Task[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Literature Review");
  const [dueDate, setDueDate] = useState(todayIST);
  const [scheduledDate, setScheduledDate] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");

  const filtered = useMemo(
    () => tasks.filter((t) => statusFilter === "all" || t.status === statusFilter),
    [tasks, statusFilter]
  );

  const progressPct = useMemo(() => {
    if (tasks.length === 0) return 0;
    return Math.round(
      (tasks.filter((t) => t.status === "completed").length / tasks.length) * 100
    );
  }, [tasks]);

  const openModal = (t?: Task) => {
    if (t) {
      setEditing(t);
      setTitle(t.title);
      setDescription(t.description);
      setCategory(t.category || "Literature Review");
      setDueDate(t.due_date || todayIST);
      setScheduledDate(t.scheduled_date || "");
      setStatus(t.status);
    } else {
      setEditing(null);
      setTitle("");
      setDescription("");
      setCategory("Literature Review");
      setDueDate(todayIST);
      setScheduledDate("");
      setStatus("todo");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify({ title: "Research task title is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      context: "phd" as const,
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || "Research",
      due_date: dueDate || null,
      scheduled_date: scheduledDate || null,
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    };

    if (editing) {
      const { data, error } = await supabase
        .from("tasks")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setTasks((prev) => prev.map((x) => (x.id === editing.id ? (data as Task) : x)));
        notify({ title: "Research task updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase.from("tasks").insert(payload).select("*").single();
      if (!error && data) {
        setTasks((prev) => [data as Task, ...prev]);
        notify({ title: "Research task added", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const toggleStatus = async (t: Task) => {
    const supabase = createClient();
    if (!supabase) return;
    const next: TaskStatus = t.status === "completed" ? "todo" : "completed";
    const { error } = await supabase
      .from("tasks")
      .update({
        status: next,
        completed_at: next === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", t.id);
    if (!error) {
      setTasks((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: next } : x)));
    }
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) {
      setTasks((prev) => prev.filter((x) => x.id !== id));
      notify({ title: "Research task deleted", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">PhD &amp; Research</h1>
          <p className="text-xs text-text-muted">
            Research tasks, deadlines, progress, descriptions, and key dates.
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          Add Research Task
        </Button>
      </div>

      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs text-text-muted">Research Progress</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-rose">{progressPct}%</p>
            <p className="text-xs text-text-subtle">
              {tasks.filter((t) => t.status === "completed").length} of {tasks.length} research
              tasks completed
            </p>
          </div>
          <div className="w-full max-w-md">
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-accent" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All"],
            ["todo", "To Do"],
            ["in_progress", "In Progress"],
            ["completed", "Completed"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setStatusFilter(key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              statusFilter === key
                ? "border-accent bg-accent-soft text-rose"
                : "border-border bg-surface text-text-muted hover:text-text"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No research tasks yet"
          description="Track manuscripts, experiments, advisor reviews, and submission deadlines."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Add Research Task
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <Card key={t.id} className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <button
                  type="button"
                  onClick={() => toggleStatus(t)}
                  className="mt-0.5 shrink-0 text-text-subtle hover:text-rose"
                >
                  {t.status === "completed" ? (
                    <CheckCircle2 className="h-5 w-5 text-success" />
                  ) : (
                    <Circle className="h-5 w-5" />
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle
                      className={cn(
                        "text-base",
                        t.status === "completed" && "text-text-subtle line-through"
                      )}
                    >
                      {t.title}
                    </CardTitle>
                    {t.category ? <Badge variant="accent">{t.category}</Badge> : null}
                    <Badge
                      variant={
                        t.status === "completed"
                          ? "success"
                          : t.status === "in_progress"
                          ? "warning"
                          : "default"
                      }
                    >
                      {t.status.replace("_", " ")}
                    </Badge>
                  </div>
                  {t.description ? <CardDescription>{t.description}</CardDescription> : null}
                  <div className="flex flex-wrap gap-3 text-[11px] text-text-subtle">
                    {t.due_date ? (
                      <span>Deadline: {formatISTDate(t.due_date, "d MMM yyyy")}</span>
                    ) : null}
                    {t.scheduled_date ? (
                      <span>Key date: {formatISTDate(t.scheduled_date, "d MMM yyyy")}</span>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" onClick={() => openModal(t)}>
                  <Edit3 className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleDelete(t.id)}
                  className="text-danger hover:bg-danger/10"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Research Task" : "Add Research Task"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="phd-title">Task Title</Label>
            <Input
              id="phd-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="phd-desc">Description</Label>
            <Textarea
              id="phd-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="phd-cat">Category / Milestone</Label>
              <Input
                id="phd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="phd-status">Completion Status</Label>
              <Select
                id="phd-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="phd-due">Deadline (IST)</Label>
              <Input
                id="phd-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="phd-date">Relevant Date (IST)</Label>
              <Input
                id="phd-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Research Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
