"use client";

import React, { useEffect, useMemo, useState } from "react";
import { addDays, addMonths, format } from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  combineISTDateTimeToISO,
  formatISTDate,
  formatISTTime,
  get2027Months,
  getMonthGridDatesIST,
  getTodayIST,
  getWeekDatesIST,
  parseISTDate,
} from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { CalendarEvent, Task } from "@/types/database";

type CalendarView = "daily" | "weekly" | "monthly" | "yearly";

const EVENT_CATEGORIES = ["Personal", "PhD & Research", "Study", "Content", "Health", "Milestone"];

export function CalendarClient({
  userId,
  initialEvents,
  initialTasks,
}: {
  userId: string;
  initialEvents: CalendarEvent[];
  initialTasks: Task[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [view, setView] = useState<CalendarView>("monthly");
  const [selectedDate, setSelectedDate] = useState<string>(
    todayIST.startsWith("2027-") ? todayIST : "2027-01-01"
  );
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [tasks] = useState<Task[]>(initialTasks);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Personal");
  const [eventDate, setEventDate] = useState(selectedDate);
  const [allDay, setAllDay] = useState(false);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [reminderMinutes, setReminderMinutes] = useState<string>("15");
  const [saving, setSaving] = useState(false);

  // Realtime sync
  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    const channel = supabase
      .channel("calendar-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "calendar_events", filter: `user_id=eq.${userId}` },
        async () => {
          const { data } = await supabase
            .from("calendar_events")
            .select("*")
            .eq("user_id", userId)
            .order("event_date", { ascending: true });
          if (data) setEvents(data as CalendarEvent[]);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const currentYearMonth = selectedDate.slice(0, 7);

  const openCreateModal = (dateStr: string = selectedDate) => {
    setEditingEvent(null);
    setTitle("");
    setDescription("");
    setCategory("Personal");
    setEventDate(dateStr);
    setAllDay(false);
    setStartTime("09:00");
    setEndTime("10:00");
    setReminderMinutes("15");
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDescription(ev.description);
    setCategory(ev.category);
    setEventDate(ev.event_date);
    setAllDay(ev.all_day);
    setStartTime(ev.start_at ? formatISTTime(ev.start_at, "HH:mm") : "09:00");
    setEndTime(ev.end_at ? formatISTTime(ev.end_at, "HH:mm") : "10:00");
    setReminderMinutes(ev.reminder_minutes !== null ? String(ev.reminder_minutes) : "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify({ title: "Event title is required", type: "error" });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const nextStartAt = allDay ? null : combineISTDateTimeToISO(eventDate, startTime);
      const nextReminderMinutes = reminderMinutes !== "" ? Number(reminderMinutes) : null;
      const resetTrigger =
        !editingEvent ||
        editingEvent.start_at !== nextStartAt ||
        editingEvent.reminder_minutes !== nextReminderMinutes;

      const payload = {
        user_id: userId,
        title: title.trim(),
        description: description.trim(),
        category,
        event_date: eventDate,
        all_day: allDay,
        start_at: nextStartAt,
        end_at: allDay ? null : combineISTDateTimeToISO(eventDate, endTime),
        reminder_minutes: nextReminderMinutes,
        ...(resetTrigger ? { reminder_triggered_at: null } : {}),
      };

      if (editingEvent) {
        const { data, error } = await supabase
          .from("calendar_events")
          .update(payload)
          .eq("id", editingEvent.id)
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setEvents((prev) =>
            prev.map((item) => (item.id === editingEvent.id ? (data as CalendarEvent) : item))
          );
        }
        notify({ title: "Event updated", type: "success" });
      } else {
        const { data, error } = await supabase
          .from("calendar_events")
          .insert(payload)
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setEvents((prev) => [...prev, data as CalendarEvent]);
        }
        notify({ title: "Event created", type: "success" });
      }

      setModalOpen(false);
    } catch (err) {
      notify({
        title: "Failed to save event",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("calendar_events").delete().eq("id", id);
    if (error) {
      notify({ title: "Delete failed", description: error.message, type: "error" });
      return;
    }
    setEvents((prev) => prev.filter((e) => e.id !== id));
    notify({ title: "Event deleted", type: "info" });
  };

  const navigateStep = (direction: -1 | 1) => {
    const anchor = parseISTDate(selectedDate);
    if (view === "daily") {
      setSelectedDate(format(addDays(anchor, direction), "yyyy-MM-dd"));
    } else if (view === "weekly") {
      setSelectedDate(format(addDays(anchor, direction * 7), "yyyy-MM-dd"));
    } else if (view === "monthly") {
      setSelectedDate(format(addMonths(anchor, direction), "yyyy-MM-dd"));
    } else {
      setSelectedDate("2027-01-01");
    }
  };

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) || [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const t of tasks) {
      const dateKey = t.scheduled_date || t.due_date;
      if (!dateKey) continue;
      const list = map.get(dateKey) || [];
      list.push(t);
      map.set(dateKey, list);
    }
    return map;
  }, [tasks]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => e.event_date >= todayIST)
        .sort((a, b) => a.event_date.localeCompare(b.event_date))
        .slice(0, 8),
    [events, todayIST]
  );

  const weekDates = useMemo(() => getWeekDatesIST(selectedDate), [selectedDate]);
  const monthGrid = useMemo(() => getMonthGridDatesIST(currentYearMonth), [currentYearMonth]);
  const months2027 = useMemo(() => get2027Months(), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">2027 Calendar</h1>
          <p className="text-xs text-text-muted">
            All dates and reminders run in India Standard Time (Asia/Kolkata, UTC+05:30).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-surface p-1">
            {(["daily", "weekly", "monthly", "yearly"] as CalendarView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors",
                  view === v
                    ? "bg-accent-soft text-rose"
                    : "text-text-muted hover:text-text"
                )}
              >
                {v}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => openCreateModal(selectedDate)}>
            <Plus className="h-4 w-4" />
            New Event
          </Button>
        </div>
      </div>

      {/* Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
        <div className="flex items-center gap-2">
          {view !== "yearly" ? (
            <>
              <Button variant="outline" size="icon" onClick={() => navigateStep(-1)} aria-label="Previous">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={() => navigateStep(1)} aria-label="Next">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </>
          ) : null}
          <h2 className="ml-1 font-serif text-xl font-semibold text-text">
            {view === "daily"
              ? formatISTDate(selectedDate, "EEEE, d MMMM yyyy")
              : view === "weekly"
              ? `${formatISTDate(weekDates[0], "d MMM")} – ${formatISTDate(weekDates[6], "d MMM yyyy")}`
              : view === "monthly"
              ? formatISTDate(`${currentYearMonth}-01`, "MMMM yyyy")
              : "Year 2027 Overview"}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="h-9 w-auto text-xs"
            aria-label="Jump to date"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelectedDate(todayIST)}
          >
            Today
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-9">
          {/* DAILY VIEW */}
          {view === "daily" ? (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{formatISTDate(selectedDate, "EEEE, d MMMM yyyy")}</CardTitle>
                  <CardDescription>Events &amp; planned tasks for this day</CardDescription>
                </div>
                <Button size="sm" variant="secondary" onClick={() => openCreateModal(selectedDate)}>
                  <Plus className="h-3.5 w-3.5" /> Add Event
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {(eventsByDate.get(selectedDate) || []).length === 0 ? (
                  <EmptyState
                    icon={CalendarDays}
                    title="No events on this day"
                    description="Schedule meetings, deadlines, or personal milestones in IST."
                    action={
                      <Button size="sm" onClick={() => openCreateModal(selectedDate)}>
                        Schedule Event
                      </Button>
                    }
                  />
                ) : (
                  <div className="space-y-2.5">
                    {(eventsByDate.get(selectedDate) || []).map((ev) => (
                      <div
                        key={ev.id}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface-elevated p-4"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium text-text">{ev.title}</span>
                            <Badge variant="accent">{ev.category}</Badge>
                            {ev.reminder_minutes !== null ? (
                              <Badge variant="muted">Reminder {ev.reminder_minutes}m</Badge>
                            ) : null}
                          </div>
                          <p className="flex items-center gap-1.5 text-xs text-text-muted">
                            <Clock className="h-3.5 w-3.5" />
                            {ev.all_day
                              ? "All day (IST)"
                              : ev.start_at
                              ? `${formatISTTime(ev.start_at)}${
                                  ev.end_at ? ` – ${formatISTTime(ev.end_at)}` : ""
                                } IST`
                              : "Time not set"}
                          </p>
                          {ev.description ? (
                            <p className="text-xs text-text-muted">{ev.description}</p>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditModal(ev)}
                            aria-label="Edit event"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(ev.id)}
                            aria-label="Delete event"
                            className="text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {(tasksByDate.get(selectedDate) || []).length > 0 ? (
                  <div className="pt-2">
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-subtle">
                      Tasks for this date
                    </h4>
                    <div className="space-y-1.5">
                      {(tasksByDate.get(selectedDate) || []).map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                        >
                          <span
                            className={cn(
                              t.status === "completed" && "text-text-subtle line-through"
                            )}
                          >
                            {t.title}
                          </span>
                          <Badge variant={t.status === "completed" ? "success" : "default"}>
                            {t.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {/* WEEKLY VIEW */}
          {view === "weekly" ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
              {weekDates.map((d) => {
                const dayEvents = eventsByDate.get(d) || [];
                const dayTasks = tasksByDate.get(d) || [];
                const isToday = d === todayIST;
                const isSelected = d === selectedDate;
                return (
                  <Card
                    key={d}
                    className={cn(
                      "flex min-h-[220px] flex-col p-3",
                      isSelected && "border-accent",
                      isToday && "bg-accent-soft/30"
                    )}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(d);
                          setView("daily");
                        }}
                        className="text-left"
                      >
                        <p className="text-[11px] font-medium text-text-subtle">
                          {formatISTDate(d, "EEE")}
                        </p>
                        <p className={cn("text-base font-semibold", isToday && "text-rose")}>
                          {formatISTDate(d, "d MMM")}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateModal(d)}
                        aria-label={`Add event on ${d}`}
                        className="rounded-lg p-1 text-text-subtle hover:bg-surface-muted hover:text-rose"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="w-full rounded-lg bg-accent-soft px-2 py-1 text-left text-[11px] font-medium text-rose hover:bg-blush"
                        >
                          <p className="truncate">{ev.title}</p>
                        </button>
                      ))}
                      {dayTasks.map((t) => (
                        <div
                          key={t.id}
                          className="truncate rounded-lg border border-border bg-surface-elevated px-2 py-1 text-[11px] text-text-muted"
                        >
                          • {t.title}
                        </div>
                      ))}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : null}

          {/* MONTHLY VIEW */}
          {view === "monthly" ? (
            <Card className="p-4">
              <div className="grid grid-cols-7 gap-1 pb-2 text-center text-xs font-semibold text-text-subtle">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.map((d) => {
                  const inMonth = d.startsWith(currentYearMonth);
                  const dayEvents = eventsByDate.get(d) || [];
                  const dayTasks = tasksByDate.get(d) || [];
                  const isToday = d === todayIST;
                  const isSelected = d === selectedDate;
                  return (
                    <div
                      key={d}
                      onClick={() => setSelectedDate(d)}
                      onDoubleClick={() => openCreateModal(d)}
                      className={cn(
                        "min-h-[88px] cursor-pointer rounded-xl border p-1.5 transition-colors sm:min-h-[104px]",
                        inMonth
                          ? "border-border bg-surface-elevated hover:border-border-strong"
                          : "border-transparent bg-surface-muted/40 opacity-50",
                        isSelected && "border-accent ring-1 ring-accent/40",
                        isToday && "bg-accent-soft/40"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "flex h-6 w-6 items-center justify-center rounded-lg text-xs font-medium",
                            isToday ? "bg-accent text-accent-foreground" : "text-text"
                          )}
                        >
                          {Number(d.slice(8, 10))}
                        </span>
                        {dayTasks.length > 0 ? (
                          <span className="text-[10px] text-text-subtle">{dayTasks.length}t</span>
                        ) : null}
                      </div>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(ev);
                            }}
                            className="block w-full truncate rounded-md bg-accent-soft px-1.5 py-0.5 text-left text-[10px] font-medium text-rose hover:bg-blush"
                          >
                            {ev.title}
                          </button>
                        ))}
                        {dayEvents.length > 2 ? (
                          <p className="px-1 text-[10px] text-text-subtle">
                            +{dayEvents.length - 2} more
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : null}

          {/* YEARLY 2027 VIEW */}
          {view === "yearly" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {months2027.map((m) => {
                const grid = getMonthGridDatesIST(m.yearMonth);
                const monthCount = events.filter((e) => e.event_date.startsWith(m.yearMonth)).length;
                return (
                  <Card key={m.yearMonth} className="p-4">
                    <div className="mb-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(`${m.yearMonth}-01`);
                          setView("monthly");
                        }}
                        className="font-serif text-base font-semibold text-text hover:text-rose"
                      >
                        {m.label}
                      </button>
                      <Badge variant={monthCount > 0 ? "accent" : "default"}>
                        {monthCount} events
                      </Badge>
                    </div>
                    <div className="grid grid-cols-7 gap-0.5 text-center text-[10px]">
                      {grid.map((d) => {
                        const inM = d.startsWith(m.yearMonth);
                        const hasEv = (eventsByDate.get(d) || []).length > 0;
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => {
                              setSelectedDate(d);
                              setView("daily");
                            }}
                            className={cn(
                              "h-6 rounded text-[10px]",
                              !inM && "opacity-25",
                              hasEv && inM && "bg-accent-soft font-semibold text-rose",
                              d === todayIST && "bg-accent text-accent-foreground"
                            )}
                          >
                            {Number(d.slice(8, 10))}
                          </button>
                        );
                      })}
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Upcoming Events Sidebar */}
        <div className="space-y-4 xl:col-span-3">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Upcoming Events</CardTitle>
                <CardDescription>Next scheduled dates in IST</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {upcomingEvents.length === 0 ? (
                <p className="text-xs text-text-muted">No upcoming events yet.</p>
              ) : (
                <ul className="space-y-2">
                  {upcomingEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="rounded-xl border border-border bg-surface-elevated p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(ev)}
                          className="text-left text-xs font-semibold text-text hover:text-rose"
                        >
                          {ev.title}
                        </button>
                        <Badge variant="muted">{ev.category}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-text-muted">
                        {formatISTDate(ev.event_date, "EEE, d MMM yyyy")}
                        {!ev.all_day && ev.start_at ? ` • ${formatISTTime(ev.start_at)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Create / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? "Edit Event" : "New Calendar Event"}
        description="Scheduled in Asia/Kolkata (IST). No recurring rules."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="ev-title">Title</Label>
            <Input
              id="ev-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ev-date">Date (IST)</Label>
              <Input
                id="ev-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="ev-cat">Category</Label>
              <Select
                id="ev-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-text-muted">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(e) => setAllDay(e.target.checked)}
              className="rounded border-border-strong accent-rose"
            />
            All-day event
          </label>

          {!allDay ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="ev-start">Start (IST)</Label>
                <Input
                  id="ev-start"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="ev-end">End (IST)</Label>
                <Input
                  id="ev-end"
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                />
              </div>
            </div>
          ) : null}

          <div>
            <Label htmlFor="ev-rem">Reminder</Label>
            <Select
              id="ev-rem"
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
            >
              <option value="">No reminder</option>
              <option value="0">At event time</option>
              <option value="15">15 minutes before</option>
              <option value="30">30 minutes before</option>
              <option value="60">1 hour before</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="ev-desc">Notes</Label>
            <Textarea
              id="ev-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="flex justify-between gap-2 pt-2">
            {editingEvent ? (
              <Button
                type="button"
                variant="danger"
                onClick={() => {
                  void handleDelete(editingEvent.id);
                  setModalOpen(false);
                }}
              >
                Delete
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Event"}
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
