"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { combineISTDateTimeToISO, getTodayIST } from "@/lib/datetime";
import { Loader2 } from "lucide-react";

type QuickAddTab = "task" | "event" | "journal" | "countdown";

export function QuickAddModal({
  open,
  onClose,
  userId,
}: {
  open: boolean;
  onClose: () => void;
  userId: string;
}) {
  const router = useRouter();
  const { notify } = useToast();
  const today = getTodayIST();

  const [tab, setTab] = useState<QuickAddTab>("task");
  const [saving, setSaving] = useState(false);

  // Task fields
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDate, setTaskDate] = useState(today);
  const [taskPriority, setTaskPriority] = useState<"top" | "high" | "normal" | "low">("normal");
  const [taskReminderTime, setTaskReminderTime] = useState("");

  // Event fields
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState(today);
  const [eventAllDay, setEventAllDay] = useState(false);
  const [eventStart, setEventStart] = useState("10:00");
  const [eventEnd, setEventEnd] = useState("11:00");
  const [eventCategory, setEventCategory] = useState("Personal");
  const [eventReminderMinutes, setEventReminderMinutes] = useState("15");

  // Journal fields
  const [journalTitle, setJournalTitle] = useState("");
  const [journalDate, setJournalDate] = useState(today);
  const [journalContent, setJournalContent] = useState("");

  // Countdown fields
  const [countdownName, setCountdownName] = useState("");
  const [countdownDate, setCountdownDate] = useState("2027-12-31");
  const [countdownCategory, setCountdownCategory] = useState("Milestone");

  const resetForms = () => {
    setTaskTitle("");
    setTaskDesc("");
    setTaskReminderTime("");
    setEventTitle("");
    setJournalTitle("");
    setJournalContent("");
    setCountdownName("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      if (tab === "task") {
        if (!taskTitle.trim()) {
          notify({ title: "Task title is required", type: "error" });
          setSaving(false);
          return;
        }
        const { error } = await supabase.from("tasks").insert({
          user_id: userId,
          context: "daily",
          title: taskTitle.trim(),
          description: taskDesc.trim(),
          priority: taskPriority,
          is_priority: taskPriority === "top",
          scheduled_date: taskDate,
          due_date: taskDate,
          year_month: taskDate.slice(0, 7),
          reminder_at: taskReminderTime
            ? combineISTDateTimeToISO(taskDate, taskReminderTime)
            : null,
          status: "todo",
        });
        if (error) throw error;
        notify({ title: "Task added", description: taskTitle.trim(), type: "success" });
      } else if (tab === "event") {
        if (!eventTitle.trim()) {
          notify({ title: "Event title is required", type: "error" });
          setSaving(false);
          return;
        }
        const { error } = await supabase.from("calendar_events").insert({
          user_id: userId,
          title: eventTitle.trim(),
          category: eventCategory.trim() || "Personal",
          event_date: eventDate,
          all_day: eventAllDay,
          start_at: eventAllDay ? null : combineISTDateTimeToISO(eventDate, eventStart),
          end_at: eventAllDay ? null : combineISTDateTimeToISO(eventDate, eventEnd),
          reminder_minutes:
            !eventAllDay && eventReminderMinutes !== "" ? Number(eventReminderMinutes) : null,
        });
        if (error) throw error;
        notify({ title: "Event scheduled", description: eventTitle.trim(), type: "success" });
      } else if (tab === "journal") {
        if (!journalContent.trim()) {
          notify({ title: "Journal entry cannot be empty", type: "error" });
          setSaving(false);
          return;
        }
        const { error } = await supabase.from("journal_entries").insert({
          user_id: userId,
          entry_date: journalDate,
          title: journalTitle.trim(),
          content: journalContent.trim(),
        });
        if (error) throw error;
        notify({ title: "Journal entry saved", type: "success" });
      } else if (tab === "countdown") {
        if (!countdownName.trim()) {
          notify({ title: "Countdown event name is required", type: "error" });
          setSaving(false);
          return;
        }
        const { error } = await supabase.from("countdowns").insert({
          user_id: userId,
          event_name: countdownName.trim(),
          target_date: countdownDate,
          category: countdownCategory.trim() || "Milestone",
        });
        if (error) throw error;
        notify({ title: "Countdown created", description: countdownName.trim(), type: "success" });
      }

      resetForms();
      onClose();
      router.refresh();
    } catch (err) {
      notify({
        title: "Could not save item",
        description: err instanceof Error ? err.message : "Unexpected error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Quick Add"
      description="Create a task, calendar event, journal entry, or countdown in IST."
    >
      <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-xl bg-surface-muted p-1">
        {(
          [
            ["task", "Task"],
            ["event", "Event"],
            ["journal", "Journal"],
            ["countdown", "Countdown"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
              tab === key
                ? "bg-surface text-rose shadow-xs"
                : "text-text-muted hover:text-text"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {tab === "task" ? (
          <>
            <div>
              <Label htmlFor="qa-task-title">Task Title</Label>
              <Input
                id="qa-task-title"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Write literature review notes..."
                required
              />
            </div>
            <div>
              <Label htmlFor="qa-task-desc">Description</Label>
              <Textarea
                id="qa-task-desc"
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Optional details..."
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="qa-task-date">Date (IST)</Label>
                <Input
                  id="qa-task-date"
                  type="date"
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="qa-task-priority">Priority</Label>
                <Select
                  id="qa-task-priority"
                  value={taskPriority}
                  onChange={(e) =>
                    setTaskPriority(e.target.value as "top" | "high" | "normal" | "low")
                  }
                >
                  <option value="top">Top Priority</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </Select>
              </div>
            </div>
            <div>
              <Label htmlFor="qa-task-rem">Reminder Time (IST, optional)</Label>
              <Input
                id="qa-task-rem"
                type="time"
                value={taskReminderTime}
                onChange={(e) => setTaskReminderTime(e.target.value)}
              />
            </div>
          </>
        ) : null}

        {tab === "event" ? (
          <>
            <div>
              <Label htmlFor="qa-event-title">Event Title</Label>
              <Input
                id="qa-event-title"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Advisor check-in"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="qa-event-date">Date (IST)</Label>
                <Input
                  id="qa-event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="qa-event-cat">Category</Label>
                <Input
                  id="qa-event-cat"
                  value={eventCategory}
                  onChange={(e) => setEventCategory(e.target.value)}
                  placeholder="Personal"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-text-muted">
              <input
                type="checkbox"
                checked={eventAllDay}
                onChange={(e) => setEventAllDay(e.target.checked)}
                className="rounded border-border-strong accent-rose"
              />
              All-day event
            </label>
            {!eventAllDay ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="qa-event-start">Start Time (IST)</Label>
                    <Input
                      id="qa-event-start"
                      type="time"
                      value={eventStart}
                      onChange={(e) => setEventStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="qa-event-end">End Time (IST)</Label>
                    <Input
                      id="qa-event-end"
                      type="time"
                      value={eventEnd}
                      onChange={(e) => setEventEnd(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="qa-event-rem">Reminder</Label>
                  <Select
                    id="qa-event-rem"
                    value={eventReminderMinutes}
                    onChange={(e) => setEventReminderMinutes(e.target.value)}
                  >
                    <option value="">No reminder</option>
                    <option value="0">At event time</option>
                    <option value="15">15 minutes before</option>
                    <option value="30">30 minutes before</option>
                    <option value="60">1 hour before</option>
                  </Select>
                </div>
              </>
            ) : null}
          </>
        ) : null}

        {tab === "journal" ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="qa-journal-date">Date (IST)</Label>
                <Input
                  id="qa-journal-date"
                  type="date"
                  value={journalDate}
                  onChange={(e) => setJournalDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="qa-journal-title">Title (optional)</Label>
                <Input
                  id="qa-journal-title"
                  value={journalTitle}
                  onChange={(e) => setJournalTitle(e.target.value)}
                  placeholder="Evening reflection"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="qa-journal-content">Entry</Label>
              <Textarea
                id="qa-journal-content"
                value={journalContent}
                onChange={(e) => setJournalContent(e.target.value)}
                placeholder="Write freely..."
                rows={4}
                required
              />
            </div>
          </>
        ) : null}

        {tab === "countdown" ? (
          <>
            <div>
              <Label htmlFor="qa-cd-name">Event Name</Label>
              <Input
                id="qa-cd-name"
                value={countdownName}
                onChange={(e) => setCountdownName(e.target.value)}
                placeholder="Thesis Submission"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="qa-cd-date">Target Date (IST)</Label>
                <Input
                  id="qa-cd-date"
                  type="date"
                  value={countdownDate}
                  onChange={(e) => setCountdownDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="qa-cd-cat">Category</Label>
                <Input
                  id="qa-cd-cat"
                  value={countdownCategory}
                  onChange={(e) => setCountdownCategory(e.target.value)}
                  placeholder="Academic"
                />
              </div>
            </div>
          </>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
