"use client";

import React, { useMemo, useState } from "react";
import { BookText, Edit3, Plus, Search, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { formatISTDate, getTodayIST } from "@/lib/datetime";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { JournalEntry } from "@/types/database";

export function JournalClient({
  userId,
  initialEntries,
}: {
  userId: string;
  initialEntries: JournalEntry[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [entries, setEntries] = useState<JournalEntry[]>(initialEntries);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [entryDate, setEntryDate] = useState(todayIST);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (dateFilter && item.entry_date !== dateFilter) return false;
      if (q) {
        return (
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.entry_date.includes(q)
        );
      }
      return true;
    });
  }, [entries, searchQuery, dateFilter]);

  const openModal = (entry?: JournalEntry) => {
    if (entry) {
      setEditing(entry);
      setEntryDate(entry.entry_date);
      setTitle(entry.title);
      setContent(entry.content);
    } else {
      setEditing(null);
      setEntryDate(todayIST);
      setTitle("");
      setContent("");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      notify({ title: "Journal text cannot be empty", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const payload = {
        user_id: userId,
        entry_date: entryDate,
        title: title.trim(),
        content: content.trim(),
      };
      if (editing) {
        const { data, error } = await supabase
          .from("journal_entries")
          .update(payload)
          .eq("id", editing.id)
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setEntries((prev) =>
            prev.map((x) => (x.id === editing.id ? (data as JournalEntry) : x))
          );
        }
        notify({ title: "Journal entry updated", type: "success" });
      } else {
        const { data, error } = await supabase
          .from("journal_entries")
          .insert(payload)
          .select("*")
          .single();
        if (error) throw error;
        if (data) {
          setEntries((prev) =>
            [data as JournalEntry, ...prev].sort((a, b) =>
              b.entry_date.localeCompare(a.entry_date)
            )
          );
        }
        notify({ title: "Journal entry saved", type: "success" });
      }
      setModalOpen(false);
    } catch (err) {
      notify({
        title: "Could not save journal entry",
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
    const { error } = await supabase.from("journal_entries").delete().eq("id", id);
    if (!error) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      notify({ title: "Journal entry deleted", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Daily Journal</h1>
          <p className="text-xs text-text-muted">
            Simple, private, dated text-only entries in Asia/Kolkata.
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" />
          New Entry
        </Button>
      </div>

      {/* Browse by Date & Search */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-subtle" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search journal entries..."
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-auto"
            aria-label="Filter by date"
          />
          {dateFilter ? (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter("")}>
              Clear
            </Button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BookText}
          title="No journal entries found"
          description="Record a dated reflection or clear your search filters."
          action={
            <Button size="sm" onClick={() => openModal()}>
              Write Today&apos;s Entry
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((entry) => (
            <Card key={entry.id}>
              <CardHeader>
                <div>
                  <CardDescription>
                    {formatISTDate(entry.entry_date, "EEEE, d MMMM yyyy")}
                  </CardDescription>
                  <CardTitle className="mt-0.5">
                    {entry.title || "Journal Entry"}
                  </CardTitle>
                </div>
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" onClick={() => openModal(entry)}>
                    <Edit3 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(entry.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-muted">
                  {entry.content}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Journal Entry" : "New Journal Entry"}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="j-date">Date (IST)</Label>
              <Input
                id="j-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="j-title">Title (optional)</Label>
              <Input
                id="j-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Quiet evening thoughts"
              />
            </div>
          </div>
          <div>
            <Label htmlFor="j-content">Entry (text-only)</Label>
            <Textarea
              id="j-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              placeholder="Write your thoughts for the day..."
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Entry"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
