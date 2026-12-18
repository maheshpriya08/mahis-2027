"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Circle, Edit3, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { StudySubject, Task } from "@/types/database";

export function StudyClient({
  userId,
  initialSubjects,
  initialTasks,
}: {
  userId: string;
  initialSubjects: StudySubject[];
  initialTasks: Task[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [subjects, setSubjects] = useState<StudySubject[]>(initialSubjects);
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("all");

  // Subject Modal
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<StudySubject | null>(null);
  const [subName, setSubName] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [subTarget, setSubTarget] = useState("");

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDue, setTaskDue] = useState(todayIST);
  const [taskSubjectId, setTaskSubjectId] = useState<string>("");

  const filteredTasks = useMemo(
    () =>
      tasks.filter(
        (t) => selectedSubjectId === "all" || t.subject_id === selectedSubjectId
      ),
    [tasks, selectedSubjectId]
  );

  const overallProgress = useMemo(() => {
    if (tasks.length === 0) return 0;
    return Math.round(
      (tasks.filter((t) => t.status === "completed").length / tasks.length) * 100
    );
  }, [tasks]);

  const openSubModal = (sub?: StudySubject) => {
    if (sub) {
      setEditingSub(sub);
      setSubName(sub.name);
      setSubDesc(sub.description);
      setSubTarget(sub.target_date || "");
    } else {
      setEditingSub(null);
      setSubName("");
      setSubDesc("");
      setSubTarget("");
    }
    setSubModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      name: subName.trim(),
      description: subDesc.trim(),
      target_date: subTarget || null,
    };

    if (editingSub) {
      const { data, error } = await supabase
        .from("study_subjects")
        .update(payload)
        .eq("id", editingSub.id)
        .select("*")
        .single();
      if (!error && data) {
        setSubjects((prev) =>
          prev.map((s) => (s.id === editingSub.id ? (data as StudySubject) : s))
        );
        notify({ title: "Subject updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("study_subjects")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setSubjects((prev) => [...prev, data as StudySubject]);
        notify({ title: "Subject created", type: "success" });
      }
    }
    setSubModalOpen(false);
  };

  const deleteSubject = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("study_subjects").delete().eq("id", id);
    if (!error) {
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      if (selectedSubjectId === id) setSelectedSubjectId("all");
      notify({ title: "Subject deleted", type: "info" });
    }
  };

  const handleAddStudyTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: userId,
        context: "study",
        subject_id: taskSubjectId || null,
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        due_date: taskDue || null,
        status: "todo",
      })
      .select("*")
      .single();

    if (!error && data) {
      setTasks((prev) => [data as Task, ...prev]);
      setTaskTitle("");
      setTaskDesc("");
      setTaskModalOpen(false);
      notify({ title: "Study task added", type: "success" });
    }
  };

  const toggleTask = async (t: Task) => {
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

  const deleteTask = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (!error) setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Study &amp; Learning</h1>
          <p className="text-xs text-text-muted">
            Organize subjects, study tasks, deadlines, and learning progress.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => openSubModal()}>
            <Plus className="h-4 w-4" /> New Subject
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setTaskSubjectId(selectedSubjectId !== "all" ? selectedSubjectId : subjects[0]?.id || "");
              setTaskModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Study Task
          </Button>
        </div>
      </div>

      {/* Overall Study Progress */}
      <Card>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs text-text-muted">Overall Study Completion</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-rose">{overallProgress}%</p>
            <p className="text-xs text-text-subtle">
              {subjects.length} subjects • {tasks.filter((t) => t.status === "completed").length}/
              {tasks.length} tasks completed
            </p>
          </div>
          <div className="w-full max-w-md">
            <div className="h-3 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${overallProgress}%` }}
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Subjects Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjects.map((sub) => {
          const subTasks = tasks.filter((t) => t.subject_id === sub.id);
          const done = subTasks.filter((t) => t.status === "completed").length;
          const pct = subTasks.length > 0 ? Math.round((done / subTasks.length) * 100) : sub.progress;
          const isSelected = selectedSubjectId === sub.id;
          return (
            <Card
              key={sub.id}
              className={cn(
                "cursor-pointer transition-all",
                isSelected && "border-accent ring-1 ring-accent/40"
              )}
              onClick={() => setSelectedSubjectId(isSelected ? "all" : sub.id)}
            >
              <CardHeader>
                <div>
                  <CardTitle>{sub.name}</CardTitle>
                  {sub.description ? <CardDescription>{sub.description}</CardDescription> : null}
                </div>
                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <Button size="icon" variant="ghost" onClick={() => openSubModal(sub)}>
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteSubject(sub.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex justify-between text-xs text-text-muted">
                  <span>
                    {done}/{subTasks.length} tasks
                  </span>
                  <span>{pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Study Tasks List */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Study Tasks</CardTitle>
            <CardDescription>
              {selectedSubjectId === "all"
                ? "Showing tasks across all subjects"
                : `Filtered by ${subjects.find((s) => s.id === selectedSubjectId)?.name || "Subject"}`}
            </CardDescription>
          </div>
          {selectedSubjectId !== "all" ? (
            <Button size="sm" variant="ghost" onClick={() => setSelectedSubjectId("all")}>
              Show All
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          {filteredTasks.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No study tasks yet"
              description="Create subjects and add study tasks with target deadlines."
              action={
                <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                  Add Study Task
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {filteredTasks.map((t) => {
                const subj = subjects.find((s) => s.id === t.subject_id);
                return (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5"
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
                    <div className="flex shrink-0 items-center gap-2">
                      {subj ? <Badge variant="accent">{subj.name}</Badge> : null}
                      {t.due_date ? (
                        <Badge variant="muted">{formatISTDate(t.due_date, "d MMM")}</Badge>
                      ) : null}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteTask(t.id)}
                        className="text-danger hover:bg-danger/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Subject Modal */}
      <Modal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        title={editingSub ? "Edit Subject" : "New Subject"}
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div>
            <Label htmlFor="sub-name">Subject Name</Label>
            <Input
              id="sub-name"
              value={subName}
              onChange={(e) => setSubName(e.target.value)}
              placeholder="Statistical Modeling / Deep Learning"
              required
            />
          </div>
          <div>
            <Label htmlFor="sub-desc">Description</Label>
            <Textarea
              id="sub-desc"
              value={subDesc}
              onChange={(e) => setSubDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="sub-date">Target Date (optional)</Label>
            <Input
              id="sub-date"
              type="date"
              value={subTarget}
              onChange={(e) => setSubTarget(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSubModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Subject</Button>
          </div>
        </form>
      </Modal>

      {/* Study Task Modal */}
      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add Study Task"
      >
        <form onSubmit={handleAddStudyTask} className="space-y-4">
          <div>
            <Label htmlFor="st-sub">Subject</Label>
            <Select
              id="st-sub"
              value={taskSubjectId}
              onChange={(e) => setTaskSubjectId(e.target.value)}
            >
              <option value="">General Study</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="st-title">Task Title</Label>
            <Input
              id="st-title"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="st-desc">Notes</Label>
            <Textarea
              id="st-desc"
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="st-due">Deadline (IST)</Label>
            <Input
              id="st-due"
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTaskModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Study Task</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
