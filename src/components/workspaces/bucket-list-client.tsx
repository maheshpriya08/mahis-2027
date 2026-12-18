"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Edit3, ListChecks, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { BucketListItem } from "@/types/database";

export function BucketListClient({
  userId,
  initialItems,
}: {
  userId: string;
  initialItems: BucketListItem[];
}) {
  const { notify } = useToast();
  const [items, setItems] = useState<BucketListItem[]>(initialItems);
  const [catFilter, setCatFilter] = useState("All");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BucketListItem | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Experience");
  const [targetDate, setTargetDate] = useState("2027-12-31");
  const [imageUrl, setImageUrl] = useState("");
  const [status, setStatus] = useState<BucketListItem["status"]>("planned");

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    items.forEach((i) => set.add(i.category));
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(
    () => items.filter((i) => catFilter === "All" || i.category === catFilter),
    [items, catFilter]
  );

  const openModal = (item?: BucketListItem) => {
    if (item) {
      setEditing(item);
      setTitle(item.title);
      setDescription(item.description);
      setCategory(item.category);
      setTargetDate(item.target_date || "");
      setImageUrl(item.image_url);
      setStatus(item.status);
    } else {
      setEditing(null);
      setTitle("");
      setDescription("");
      setCategory("Experience");
      setTargetDate("2027-12-31");
      setImageUrl("");
      setStatus("planned");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || "Experience",
      target_date: targetDate || null,
      image_url: imageUrl.trim(),
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    };

    if (editing) {
      const { data, error } = await supabase
        .from("bucket_list_items")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) =>
          prev.map((x) => (x.id === editing.id ? (data as BucketListItem) : x))
        );
        notify({ title: "Bucket list item updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("bucket_list_items")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) => [data as BucketListItem, ...prev]);
        notify({ title: "Added to 2027 Bucket List", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const toggleComplete = async (item: BucketListItem) => {
    const supabase = createClient();
    if (!supabase) return;
    const next: BucketListItem["status"] =
      item.status === "completed" ? "planned" : "completed";
    const { error } = await supabase
      .from("bucket_list_items")
      .update({
        status: next,
        completed_at: next === "completed" ? new Date().toISOString() : null,
      })
      .eq("id", item.id);
    if (!error) {
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, status: next } : x)));
    }
  };

  const deleteItem = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("bucket_list_items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">2027 Bucket List</h1>
          <p className="text-xs text-text-muted">
            {items.filter((i) => i.status === "completed").length} of {items.length} dreams
            accomplished
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" /> Add Bucket List Item
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCatFilter(c)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              catFilter === c
                ? "border-accent bg-accent-soft text-rose"
                : "border-border bg-surface text-text-muted"
            )}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Your 2027 Bucket List awaits"
          description="Add experiences, milestones, and adventures you want to achieve in 2027."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Add First Item
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Card key={item.id} className="overflow-hidden p-0">
              {item.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="h-44 w-full object-cover"
                />
              ) : null}
              <div className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="accent">{item.category}</Badge>
                    <Badge
                      variant={
                        item.status === "completed"
                          ? "success"
                          : item.status === "in_progress"
                          ? "warning"
                          : "default"
                      }
                    >
                      {item.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openModal(item)}>
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteItem(item.id)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div>
                  <CardTitle
                    className={cn(
                      item.status === "completed" && "text-text-subtle line-through"
                    )}
                  >
                    {item.title}
                  </CardTitle>
                  {item.description ? (
                    <CardDescription className="mt-1">{item.description}</CardDescription>
                  ) : null}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-text-subtle">
                    {item.target_date
                      ? `Target: ${formatISTDate(item.target_date, "d MMM yyyy")}`
                      : "No deadline"}
                  </span>
                  <Button
                    size="sm"
                    variant={item.status === "completed" ? "secondary" : "outline"}
                    onClick={() => toggleComplete(item)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {item.status === "completed" ? "Completed" : "Mark Done"}
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Bucket List Item" : "Add Bucket List Item"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="bl-title">Title</Label>
            <Input
              id="bl-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="bl-desc">Description</Label>
            <Textarea
              id="bl-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="bl-cat">Category</Label>
              <Input
                id="bl-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="bl-status">Progress Status</Label>
              <Select
                id="bl-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as BucketListItem["status"])}
              >
                <option value="planned">Planned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="bl-date">Target Date (IST)</Label>
              <Input
                id="bl-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="bl-img">Image URL (optional)</Label>
              <Input
                id="bl-img"
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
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
