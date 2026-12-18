"use client";

import React, { useMemo, useState } from "react";
import { Edit3, Library, Plus, Star, Target, Trash2 } from "lucide-react";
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
import type { ReadingGoal, ReadingItem } from "@/types/database";

export function ReadingClient({
  userId,
  initialItems,
  initialGoal,
}: {
  userId: string;
  initialItems: ReadingItem[];
  initialGoal: ReadingGoal | null;
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [items, setItems] = useState<ReadingItem[]>(initialItems);
  const [goal, setGoal] = useState<ReadingGoal>(
    initialGoal || {
      id: "",
      user_id: userId,
      year: 2027,
      target_books: 12,
      target_articles: 24,
      target_papers: 24,
      created_at: "",
      updated_at: "",
    }
  );

  const [statusTab, setStatusTab] = useState<"all" | "reading" | "to_read" | "completed">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | ReadingItem["item_type"]>("all");

  // Item Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReadingItem | null>(null);
  const [itemType, setItemType] = useState<ReadingItem["item_type"]>("book");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState<ReadingItem["status"]>("to_read");
  const [startDate, setStartDate] = useState("");
  const [completionDate, setCompletionDate] = useState("");
  const [progress, setProgress] = useState(0);
  const [rating, setRating] = useState<number>(5);
  const [notes, setNotes] = useState("");

  // Goal Modal
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [targetBooks, setTargetBooks] = useState(goal.target_books);
  const [targetArticles, setTargetArticles] = useState(goal.target_articles);
  const [targetPapers, setTargetPapers] = useState(goal.target_papers);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusTab !== "all" && item.status !== statusTab) return false;
      if (typeFilter !== "all" && item.item_type !== typeFilter) return false;
      return true;
    });
  }, [items, statusTab, typeFilter]);

  const completedCounts = useMemo(() => {
    const done = items.filter((i) => i.status === "completed");
    return {
      book: done.filter((i) => i.item_type === "book").length,
      article: done.filter((i) => i.item_type === "article").length,
      research_paper: done.filter((i) => i.item_type === "research_paper").length,
    };
  }, [items]);

  const openModal = (item?: ReadingItem) => {
    if (item) {
      setEditing(item);
      setItemType(item.item_type);
      setTitle(item.title);
      setAuthor(item.author);
      setCategory(item.category);
      setStatus(item.status);
      setStartDate(item.start_date || "");
      setCompletionDate(item.completion_date || "");
      setProgress(item.progress);
      setRating(item.rating ?? 5);
      setNotes(item.notes);
    } else {
      setEditing(null);
      setItemType("book");
      setTitle("");
      setAuthor("");
      setCategory("");
      setStatus("reading");
      setStartDate(todayIST);
      setCompletionDate("");
      setProgress(0);
      setRating(5);
      setNotes("");
    }
    setModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      item_type: itemType,
      title: title.trim(),
      author: author.trim(),
      category: category.trim(),
      status,
      start_date: startDate || null,
      completion_date:
        status === "completed" ? completionDate || todayIST : completionDate || null,
      progress: status === "completed" ? 100 : Math.max(0, Math.min(100, progress)),
      rating: status === "completed" ? rating : null,
      notes: notes.trim(),
    };

    if (editing) {
      const { data, error } = await supabase
        .from("reading_items")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) => prev.map((x) => (x.id === editing.id ? (data as ReadingItem) : x)));
        notify({ title: "Reading record updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("reading_items")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) => [data as ReadingItem, ...prev]);
        notify({ title: "Reading record added", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const deleteItem = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("reading_items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("reading_goals")
      .upsert(
        {
          user_id: userId,
          year: 2027,
          target_books: Math.max(0, Number(targetBooks) || 0),
          target_articles: Math.max(0, Number(targetArticles) || 0),
          target_papers: Math.max(0, Number(targetPapers) || 0),
        },
        { onConflict: "user_id,year" }
      )
      .select("*")
      .single();

    if (!error && data) {
      setGoal(data as ReadingGoal);
      setGoalModalOpen(false);
      notify({ title: "2027 reading goals updated", type: "success" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Reading Tracker</h1>
          <p className="text-xs text-text-muted">
            Books, articles, and research papers with 2027 goals and ratings.
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setGoalModalOpen(true)}>
            <Target className="h-4 w-4" /> Reading Goals
          </Button>
          <Button size="sm" onClick={() => openModal()}>
            <Plus className="h-4 w-4" /> Add Reading Item
          </Button>
        </div>
      </div>

      {/* 2027 Reading Goals Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: "Books", done: completedCounts.book, target: goal.target_books },
          { label: "Articles", done: completedCounts.article, target: goal.target_articles },
          { label: "Research Papers", done: completedCounts.research_paper, target: goal.target_papers },
        ].map((g) => {
          const pct = g.target > 0 ? Math.min(100, Math.round((g.done / g.target) * 100)) : 0;
          return (
            <Card key={g.label}>
              <div className="flex justify-between text-xs text-text-muted">
                <span>2027 {g.label} Goal</span>
                <span>
                  {g.done} / {g.target}
                </span>
              </div>
              <p className="mt-1 font-serif text-2xl font-semibold text-rose">{pct}%</p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", "All"],
              ["reading", "Currently Reading"],
              ["to_read", "To Read"],
              ["completed", "Completed"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusTab(k)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium",
                statusTab === k
                  ? "border-accent bg-accent-soft text-rose"
                  : "border-border bg-surface text-text-muted"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "all" | ReadingItem["item_type"])}
          className="w-44"
          aria-label="Filter by reading type"
        >
          <option value="all">All Types</option>
          <option value="book">Books</option>
          <option value="article">Articles</option>
          <option value="research_paper">Research Papers</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Library}
          title="No reading items here"
          description="Add books, articles, or research papers to track your 2027 reading journey."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Add Reading Item
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <Card key={item.id}>
              <CardHeader>
                <div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="accent">{item.item_type.replace("_", " ")}</Badge>
                    <Badge
                      variant={
                        item.status === "completed"
                          ? "success"
                          : item.status === "reading"
                          ? "warning"
                          : "default"
                      }
                    >
                      {item.status.replace("_", " ")}
                    </Badge>
                    {item.category ? <Badge variant="muted">{item.category}</Badge> : null}
                  </div>
                  <CardTitle className="mt-2">{item.title}</CardTitle>
                  {item.author ? <CardDescription>by {item.author}</CardDescription> : null}
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => openModal(item)}>
                    <Edit3 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteItem(item.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between text-xs text-text-muted">
                  <span>Progress: {item.progress}%</span>
                  {item.rating ? (
                    <span className="inline-flex items-center gap-1 text-rose">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {item.rating}/5
                    </span>
                  ) : null}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                <div className="flex flex-wrap gap-3 text-[11px] text-text-subtle">
                  {item.start_date ? (
                    <span>Started {formatISTDate(item.start_date, "d MMM yyyy")}</span>
                  ) : null}
                  {item.completion_date ? (
                    <span>Completed {formatISTDate(item.completion_date, "d MMM yyyy")}</span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reading Item Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Reading Record" : "Add Reading Record"}
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rd-type">Type</Label>
              <Select
                id="rd-type"
                value={itemType}
                onChange={(e) => setItemType(e.target.value as ReadingItem["item_type"])}
              >
                <option value="book">Book</option>
                <option value="article">Article</option>
                <option value="research_paper">Research Paper</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="rd-status">Reading Status</Label>
              <Select
                id="rd-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ReadingItem["status"])}
              >
                <option value="to_read">To Read</option>
                <option value="reading">Currently Reading</option>
                <option value="completed">Completed</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="rd-title">Title</Label>
            <Input
              id="rd-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rd-author">Author</Label>
              <Input
                id="rd-author"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="rd-cat">Category</Label>
              <Input
                id="rd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Fiction, AI, Methodology..."
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rd-start">Start Date</Label>
              <Input
                id="rd-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="rd-end">Completion Date</Label>
              <Input
                id="rd-end"
                type="date"
                value={completionDate}
                onChange={(e) => setCompletionDate(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rd-prog">Reading Progress (%)</Label>
              <Input
                id="rd-prog"
                type="number"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value) || 0)}
              />
            </div>
            <div>
              <Label htmlFor="rd-rating">Personal Rating (1–5)</Label>
              <Select
                id="rd-rating"
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
              >
                {[5, 4, 3, 2, 1].map((r) => (
                  <option key={r} value={r}>
                    {r} Stars
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="rd-notes">Notes</Label>
            <Textarea
              id="rd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>

      {/* Reading Goals Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="2027 Reading Goals"
      >
        <form onSubmit={handleSaveGoals} className="space-y-4">
          <div>
            <Label htmlFor="rg-books">Target Books</Label>
            <Input
              id="rg-books"
              type="number"
              min={0}
              value={targetBooks}
              onChange={(e) => setTargetBooks(Number(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label htmlFor="rg-art">Target Articles</Label>
            <Input
              id="rg-art"
              type="number"
              min={0}
              value={targetArticles}
              onChange={(e) => setTargetArticles(Number(e.target.value) || 0)}
            />
          </div>
          <div>
            <Label htmlFor="rg-pap">Target Research Papers</Label>
            <Input
              id="rg-pap"
              type="number"
              min={0}
              value={targetPapers}
              onChange={(e) => setTargetPapers(Number(e.target.value) || 0)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setGoalModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Goals</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
