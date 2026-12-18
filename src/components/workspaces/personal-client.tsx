"use client";

import React, { useState } from "react";
import { CheckCircle2, Circle, Heart, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Task, Workspace } from "@/types/database";

export function PersonalClient({
  userId,
  workspace,
  initialTasks,
}: {
  userId: string;
  workspace: Workspace | null;
  initialTasks: Task[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Life Admin");
  const [dueDate, setDueDate] = useState(todayIST);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        workspace_id: workspace?.id || null,
        context: "personal",
        title: title.trim(),
        description: description.trim(),
        category: category.trim() || "Personal",
        due_date: dueDate || null,
        status: "todo",
      })
      .select("*")
      .single();

    if (!error && data) {
      setTasks((prev) => [data as Task, ...prev]);
      setTitle("");
      setDescription("");
      setModalOpen(false);
      notify({ title: "Personal item added", type: "success" });
    }
  };

  const toggle = async (t: Task) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = t.status === "completed" ? "todo" : "completed";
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

  const remove = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) setTasks((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">
            {workspace?.name || "Personal"}
          </h1>
          <p className="text-xs text-text-muted">
            Personal life tasks, errands, and private reminders.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Personal Task
        </Button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Nothing in Personal yet"
          description="Keep track of personal errands, appointments, and life admin."
          action={
            <Button size="sm" onClick={() => setModalOpen(true)}>
              Add First Item
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Personal Tasks</CardTitle>
              <CardDescription>
                {tasks.filter((t) => t.status === "completed").length}/{tasks.length} completed
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {tasks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() => toggle(t)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    {t.status === "completed" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-text-subtle" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm font-medium",
                          t.status === "completed" && "text-text-subtle line-through"
                        )}
                      >
                        {t.title}
                      </p>
                      {t.description ? (
                        <p className="truncate text-xs text-text-muted">{t.description}</p>
                      ) : null}
                    </div>
                  </button>
                  <div className="flex items-center gap-2">
                    {t.category ? <Badge variant="accent">{t.category}</Badge> : null}
                    {t.due_date ? (
                      <Badge variant="muted">{formatISTDate(t.due_date, "d MMM")}</Badge>
                    ) : null}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => remove(t.id)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Personal Task">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <Label htmlFor="p-title">Title</Label>
            <Input
              id="p-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="p-desc">Notes</Label>
            <Textarea
              id="p-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="p-cat">Category</Label>
              <Input
                id="p-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="p-due">Due Date (IST)</Label>
              <Input
                id="p-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
