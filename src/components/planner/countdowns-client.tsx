"use client";

import React, { useState } from "react";
import { Edit3, Hourglass, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { daysRemainingIST, formatISTDate } from "@/lib/datetime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Countdown } from "@/types/database";

export function CountdownsClient({
  userId,
  initialCountdowns,
}: {
  userId: string;
  initialCountdowns: Countdown[];
}) {
  const { notify } = useToast();
  const [countdowns, setCountdowns] = useState<Countdown[]>(initialCountdowns);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Countdown | null>(null);
  const [eventName, setEventName] = useState("");
  const [targetDate, setTargetDate] = useState("2027-12-31");
  const [category, setCategory] = useState("Milestone");

  const openModal = (cd?: Countdown) => {
    if (cd) {
      setEditing(cd);
      setEventName(cd.event_name);
      setTargetDate(cd.target_date);
      setCategory(cd.category);
    } else {
      setEditing(null);
      setEventName("");
      setTargetDate("2027-12-31");
      setCategory("Milestone");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventName.trim()) {
      notify({ title: "Event name is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      event_name: eventName.trim(),
      target_date: targetDate,
      category: category.trim() || "Milestone",
    };

    if (editing) {
      const { data, error } = await supabase
        .from("countdowns")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setCountdowns((prev) => prev.map((c) => (c.id === editing.id ? (data as Countdown) : c)));
        notify({ title: "Countdown updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase.from("countdowns").insert(payload).select("*").single();
      if (!error && data) {
        setCountdowns((prev) => [...prev, data as Countdown]);
        notify({ title: "Countdown added", type: "success" });
      }
    }
    setModalOpen(false);
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("countdowns").delete().eq("id", id);
    if (!error) {
      setCountdowns((prev) => prev.filter((c) => c.id !== id));
      notify({ title: "Countdown removed", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Countdown Widgets</h1>
          <p className="text-xs text-text-muted">
            Track remaining days in India Standard Time for important 2027 dates.
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          New Countdown
        </Button>
      </div>

      {countdowns.length === 0 ? (
        <EmptyState
          icon={Hourglass}
          title="No countdowns yet"
          description="Create countdowns for thesis deadlines, launches, birthdays, or 2027 milestones."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Create Countdown
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {countdowns.map((cd) => {
            const diff = daysRemainingIST(cd.target_date);
            return (
              <Card key={cd.id}>
                <CardHeader>
                  <div>
                    <Badge variant="accent">{cd.category}</Badge>
                    <CardTitle className="mt-2">{cd.event_name}</CardTitle>
                    <CardDescription>{formatISTDate(cd.target_date, "EEEE, d MMM yyyy")}</CardDescription>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => openModal(cd)}>
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(cd.id)}
                      className="text-danger hover:bg-danger/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="font-serif text-4xl font-semibold text-rose">
                    {diff === 0
                      ? "Today!"
                      : diff > 0
                      ? `${diff} days`
                      : `${Math.abs(diff)} days ago`}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Countdown" : "Create Countdown"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="cd-name">Event Name</Label>
            <Input
              id="cd-name"
              value={eventName}
              onChange={(e) => setEventName(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cd-date">Target Date (IST)</Label>
              <Input
                id="cd-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="cd-cat">Category</Label>
              <Input
                id="cd-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Countdown</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
