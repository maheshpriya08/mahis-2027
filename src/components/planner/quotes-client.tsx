"use client";

import React, { useMemo, useState } from "react";
import { Heart, Plus, Quote as QuoteIcon, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { getTodayIST } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type { Quote } from "@/types/database";

export function QuotesClient({
  userId,
  initialQuotes,
}: {
  userId: string;
  initialQuotes: Quote[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();
  const [quotes, setQuotes] = useState<Quote[]>(initialQuotes);
  const [filterCategory, setFilterCategory] = useState<string>("All");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [category, setCategory] = useState("Mindset");
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    quotes.forEach((q) => set.add(q.category));
    return Array.from(set);
  }, [quotes]);

  const dailyQuote = useMemo(() => {
    if (quotes.length === 0) return null;
    const seed = Number(todayIST.replaceAll("-", "")) || 1;
    return quotes[seed % quotes.length];
  }, [quotes, todayIST]);

  const filtered = useMemo(() => {
    return quotes.filter((q) => {
      if (favoritesOnly && !q.is_favorite) return false;
      if (filterCategory !== "All" && q.category !== filterCategory) return false;
      return true;
    });
  }, [quotes, favoritesOnly, filterCategory]);

  const toggleFavorite = async (quote: Quote) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = !quote.is_favorite;
    const { error } = await supabase
      .from("quotes")
      .update({ is_favorite: next })
      .eq("id", quote.id);
    if (!error) {
      setQuotes((prev) => prev.map((q) => (q.id === quote.id ? { ...q, is_favorite: next } : q)));
    }
  };

  const handleAddQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      notify({ title: "Quote text is required", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("quotes")
        .insert({
          user_id: userId,
          text: text.trim(),
          author: author.trim() || "Personal Note",
          category: category.trim() || "Mindset",
          is_favorite: true,
          is_personal: true,
        })
        .select("*")
        .single();
      if (error) throw error;
      if (data) setQuotes((prev) => [data as Quote, ...prev]);
      setText("");
      setAuthor("");
      setModalOpen(false);
      notify({ title: "Personal quote saved", type: "success" });
    } catch (err) {
      notify({
        title: "Failed to save quote",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const deleteQuote = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("quotes").delete().eq("id", id);
    if (!error) {
      setQuotes((prev) => prev.filter((q) => q.id !== id));
      notify({ title: "Quote removed", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Motivational Quotes</h1>
          <p className="text-xs text-text-muted">
            Daily inspiration, favorite quotes, and your own personal reminders.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Personal Quote
        </Button>
      </div>

      {dailyQuote ? (
        <Card className="border-accent/30 bg-accent-soft/40 p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2">
              <Badge variant="accent">Today&apos;s Spotlight</Badge>
              <p className="font-serif text-2xl font-medium leading-snug text-text">
                “{dailyQuote.text}”
              </p>
              <p className="text-xs text-text-muted">— {dailyQuote.author}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => toggleFavorite(dailyQuote)}>
              <Heart
                className={cn(
                  "h-4 w-4",
                  dailyQuote.is_favorite && "fill-current text-rose"
                )}
              />
              {dailyQuote.is_favorite ? "Saved" : "Save"}
            </Button>
          </div>
        </Card>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                filterCategory === cat
                  ? "border-accent bg-accent-soft text-rose"
                  : "border-border bg-surface text-text-muted hover:text-text"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          variant={favoritesOnly ? "secondary" : "outline"}
          onClick={() => setFavoritesOnly((v) => !v)}
        >
          <Heart className={cn("h-3.5 w-3.5", favoritesOnly && "fill-current text-rose")} />
          Favorites ({quotes.filter((q) => q.is_favorite).length})
        </Button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={QuoteIcon}
          title="No quotes match this filter"
          description="Try another category or add your own personal motivational quote."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((q) => (
            <Card key={q.id} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="muted">{q.category}</Badge>
                  {q.is_personal ? <Badge variant="accent">Personal</Badge> : null}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => toggleFavorite(q)}
                    aria-label="Toggle favorite"
                  >
                    <Heart
                      className={cn("h-4 w-4", q.is_favorite && "fill-current text-rose")}
                    />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteQuote(q.id)}
                    aria-label="Delete quote"
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="font-serif text-lg font-medium text-text">“{q.text}”</p>
                <CardDescription>— {q.author}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Personal Quote"
      >
        <form onSubmit={handleAddQuote} className="space-y-4">
          <div>
            <Label htmlFor="q-text">Quote</Label>
            <Textarea
              id="q-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a quote or affirmation..."
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="q-author">Author / Source</Label>
              <Input
                id="q-author"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Mahi"
              />
            </div>
            <div>
              <Label htmlFor="q-cat">Category</Label>
              <Input
                id="q-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Mindset"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Quote"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
