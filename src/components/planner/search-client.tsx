"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";

export interface SearchableItem {
  id: string;
  module:
    | "Tasks"
    | "Events"
    | "Goals"
    | "Habits"
    | "Journal"
    | "Content"
    | "Reading"
    | "Finance"
    | "Bucket List"
    | "Workspaces";
  title: string;
  subtitle: string;
  href: string;
}

const MODULES = [
  "All",
  "Tasks",
  "Events",
  "Goals",
  "Habits",
  "Journal",
  "Content",
  "Reading",
  "Finance",
  "Bucket List",
  "Workspaces",
] as const;

export function SearchClient({ items }: { items: SearchableItem[] }) {
  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState<(typeof MODULES)[number]>("All");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (moduleFilter !== "All" && item.module !== moduleFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q)
      );
    });
  }, [items, query, moduleFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-text">Search 2027 Planner</h1>
        <p className="text-xs text-text-muted">
          Global and workspace-specific search across all modules.
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-3 h-4 w-4 text-text-subtle" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tasks, events, journal entries, content scripts, books, finance..."
          className="h-11 pl-11"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {MODULES.map((mod) => (
          <button
            key={mod}
            type="button"
            onClick={() => setModuleFilter(mod)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              moduleFilter === mod
                ? "border-accent bg-accent-soft text-rose"
                : "border-border bg-surface text-text-muted hover:text-text"
            )}
          >
            {mod}
          </button>
        ))}
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching records"
          description={
            query.trim()
              ? `No records found matching “${query}” in ${moduleFilter}.`
              : "Start adding items across your 2027 workspaces to search them here."
          }
        />
      ) : (
        <div className="space-y-2.5">
          {results.slice(0, 60).map((item) => (
            <Link key={`${item.module}-${item.id}`} href={item.href} className="block">
              <Card className="flex items-center justify-between gap-4 p-4 transition-colors hover:border-accent">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="accent">{item.module}</Badge>
                    <p className="truncate text-sm font-semibold text-text">{item.title}</p>
                  </div>
                  {item.subtitle ? (
                    <p className="mt-1 truncate text-xs text-text-muted">{item.subtitle}</p>
                  ) : null}
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-text-subtle" />
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
