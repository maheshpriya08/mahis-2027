"use client";

import React, { useState } from "react";
import { Clock, Edit3, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatTimeSlot } from "@/lib/datetime";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Routine } from "@/types/database";

export function RoutinesClient({
  userId,
  initialRoutines,
}: {
  userId: string;
  initialRoutines: Routine[];
}) {
  const { notify } = useToast();
  const [routines, setRoutines] = useState<Routine[]>(initialRoutines);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Routine | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [start, setStart] = useState("07:00");
  const [end, setEnd] = useState("08:00");
  const [category, setCategory] = useState("Morning");

  const openModal = (r?: Routine) => {
    if (r) {
      setEditing(r);
      setTitle(r.title);
      setDescription(r.description);
      setStart(r.time_slot_start.slice(0, 5));
      setEnd(r.time_slot_end.slice(0, 5));
      setCategory(r.category);
    } else {
      setEditing(null);
      setTitle("");
      setDescription("");
      setStart("07:00");
      setEnd("08:00");
      setCategory("Morning");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify({ title: "Routine title is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      title: title.trim(),
      description: description.trim(),
      time_slot_start: `${start}:00`,
      time_slot_end: `${end}:00`,
      category: category.trim() || "Morning",
    };

    if (editing) {
      const { data, error } = await supabase
        .from("routines")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setRoutines((prev) =>
          prev
            .map((x) => (x.id === editing.id ? (data as Routine) : x))
            .sort((a, b) => a.time_slot_start.localeCompare(b.time_slot_start))
        );
        notify({ title: "Routine updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase.from("routines").insert(payload).select("*").single();
      if (!error && data) {
        setRoutines((prev) =>
          [...prev, data as Routine].sort((a, b) =>
            a.time_slot_start.localeCompare(b.time_slot_start)
          )
        );
        notify({ title: "Routine added", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("routines").delete().eq("id", id);
    if (!error) {
      setRoutines((prev) => prev.filter((r) => r.id !== id));
      notify({ title: "Routine deleted", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Daily Routine Planner</h1>
          <p className="text-xs text-text-muted">
            Define your daily time-slot routines. Visible inside Daily Planning.
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          New Routine
        </Button>
      </div>

      {routines.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No daily routines yet"
          description="Create morning, deep-work, or evening wind-down time slots."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Create First Routine
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {routines.map((r) => (
            <Card key={r.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">
                    {formatTimeSlot(r.time_slot_start)} – {formatTimeSlot(r.time_slot_end)}
                  </Badge>
                  <Badge variant="muted">{r.category}</Badge>
                </div>
                <CardTitle className="pt-1">{r.title}</CardTitle>
                {r.description ? <CardDescription>{r.description}</CardDescription> : null}
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => openModal(r)}>
                  <Edit3 className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleDelete(r.id)}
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
        title={editing ? "Edit Routine" : "Add Daily Routine"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="rt-title">Routine Name</Label>
            <Input
              id="rt-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Morning reading & tea"
              required
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="rt-start">Start (IST)</Label>
              <Input
                id="rt-start"
                type="time"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="rt-end">End (IST)</Label>
              <Input
                id="rt-end"
                type="time"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="rt-cat">Block</Label>
              <Input
                id="rt-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Morning"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="rt-desc">Notes</Label>
            <Textarea
              id="rt-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Routine</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
