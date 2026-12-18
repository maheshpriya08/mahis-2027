"use client";

import React, { useMemo, useState } from "react";
import {
  Edit3,
  LayoutList,
  Plus,
  Settings2,
  Table as TableIcon,
  Trash2,
  Wallet,
} from "lucide-react";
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
import type { FinanceCategory, FinanceFieldDef, FinanceRecord } from "@/types/database";

type FinanceView = "table" | "cards" | "summary";

export function FinanceClient({
  userId,
  initialCategories,
  initialFieldDefs,
  initialRecords,
}: {
  userId: string;
  initialCategories: FinanceCategory[];
  initialFieldDefs: FinanceFieldDef[];
  initialRecords: FinanceRecord[];
}) {
  const { notify } = useToast();
  const todayIST = getTodayIST();

  const [categories, setCategories] = useState<FinanceCategory[]>(initialCategories);
  const [fieldDefs, setFieldDefs] = useState<FinanceFieldDef[]>(initialFieldDefs);
  const [records, setRecords] = useState<FinanceRecord[]>(initialRecords);
  const [view, setView] = useState<FinanceView>("table");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Record modal
  const [recordModalOpen, setRecordModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<FinanceRecord | null>(null);
  const [recTitle, setRecTitle] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recDate, setRecDate] = useState(todayIST);
  const [recCategoryId, setRecCategoryId] = useState("");
  const [recNotes, setRecNotes] = useState("");
  const [recCustomValues, setRecCustomValues] = useState<Record<string, string>>({});

  // Configure Categories & Custom Fields Modal
  const [configOpen, setConfigOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatKind, setNewCatKind] = useState<FinanceCategory["kind"]>("expense");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<FinanceFieldDef["field_type"]>("text");
  const [newFieldOptions, setNewFieldOptions] = useState("");

  const categoryMap = useMemo(() => {
    const map = new Map<string, FinanceCategory>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const filteredRecords = useMemo(
    () =>
      records.filter((r) => categoryFilter === "all" || r.category_id === categoryFilter),
    [records, categoryFilter]
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let other = 0;
    for (const r of filteredRecords) {
      const cat = r.category_id ? categoryMap.get(r.category_id) : undefined;
      if (cat?.kind === "income") income += Number(r.amount);
      else if (cat?.kind === "expense") expense += Number(r.amount);
      else other += Number(r.amount);
    }
    return { income, expense, other, net: income - expense };
  }, [filteredRecords, categoryMap]);

  const openRecordModal = (rec?: FinanceRecord) => {
    if (rec) {
      setEditingRecord(rec);
      setRecTitle(rec.title);
      setRecAmount(String(rec.amount));
      setRecDate(rec.record_date);
      setRecCategoryId(rec.category_id || "");
      setRecNotes(rec.notes);
      const custom: Record<string, string> = {};
      Object.entries(rec.custom_values || {}).forEach(([k, v]) => {
        custom[k] = String(v ?? "");
      });
      setRecCustomValues(custom);
    } else {
      setEditingRecord(null);
      setRecTitle("");
      setRecAmount("");
      setRecDate(todayIST);
      setRecCategoryId(categories[0]?.id || "");
      setRecNotes("");
      setRecCustomValues({});
    }
    setRecordModalOpen(true);
  };

  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTitle.trim()) {
      notify({ title: "Record title is required", type: "error" });
      return;
    }
    const amountNum = Number(recAmount);
    if (Number.isNaN(amountNum)) {
      notify({ title: "Please enter a valid numeric amount", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      title: recTitle.trim(),
      amount: amountNum,
      record_date: recDate,
      category_id: recCategoryId || null,
      notes: recNotes.trim(),
      custom_values: recCustomValues,
    };

    if (editingRecord) {
      const { data, error } = await supabase
        .from("finance_records")
        .update(payload)
        .eq("id", editingRecord.id)
        .select("*")
        .single();
      if (!error && data) {
        setRecords((prev) =>
          prev.map((x) => (x.id === editingRecord.id ? (data as FinanceRecord) : x))
        );
        notify({ title: "Financial record updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("finance_records")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setRecords((prev) => [data as FinanceRecord, ...prev]);
        notify({ title: "Financial record saved", type: "success" });
      }
    }
    setRecordModalOpen(false);
  };

  const deleteRecord = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("finance_records").delete().eq("id", id);
    if (!error) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
      notify({ title: "Record deleted", type: "info" });
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("finance_categories")
      .insert({
        user_id: userId,
        name: newCatName.trim(),
        kind: newCatKind,
        sort_order: categories.length + 1,
      })
      .select("*")
      .single();
    if (!error && data) {
      setCategories((prev) => [...prev, data as FinanceCategory]);
      setNewCatName("");
      notify({ title: "Category added", type: "success" });
    }
  };

  const deleteCategory = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("finance_categories").delete().eq("id", id);
    if (!error) {
      setCategories((prev) => prev.filter((c) => c.id !== id));
      if (categoryFilter === id) setCategoryFilter("all");
    }
  };

  const handleAddCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const key = newFieldLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_");
    const options =
      newFieldType === "select"
        ? newFieldOptions
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    const { data, error } = await supabase
      .from("finance_field_defs")
      .insert({
        user_id: userId,
        field_key: key,
        label: newFieldLabel.trim(),
        field_type: newFieldType,
        options,
        sort_order: fieldDefs.length + 1,
      })
      .select("*")
      .single();
    if (error) {
      notify({ title: "Could not add custom field", description: error.message, type: "error" });
      return;
    }
    if (data) {
      setFieldDefs((prev) => [...prev, data as FinanceFieldDef]);
      setNewFieldLabel("");
      setNewFieldOptions("");
      notify({ title: "Custom field created", type: "success" });
    }
  };

  const deleteCustomField = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("finance_field_defs").delete().eq("id", id);
    if (!error) setFieldDefs((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Finance Workspace</h1>
          <p className="text-xs text-text-muted">
            Configure your own categories, custom fields, views, and financial records. Kept
            separate from your calendar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-surface p-1">
            {(
              [
                ["table", "Table", TableIcon],
                ["cards", "Cards", LayoutList],
                ["summary", "By Category", Wallet],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setView(k)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium",
                  view === k ? "bg-accent-soft text-rose" : "text-text-muted hover:text-text"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
          <Button size="sm" variant="outline" onClick={() => setConfigOpen(true)}>
            <Settings2 className="h-4 w-4" />
            Configure Categories &amp; Fields
          </Button>
          <Button size="sm" onClick={() => openRecordModal()}>
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      {/* Totals Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-text-muted">Income (Filtered)</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-success">
            ₹{totals.income.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-text-muted">Expenses (Filtered)</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-rose">
            ₹{totals.expense.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-text-muted">Net / Other</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-text">
            ₹{totals.net.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
          </p>
        </Card>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs font-medium",
            categoryFilter === "all"
              ? "border-accent bg-accent-soft text-rose"
              : "border-border bg-surface text-text-muted"
          )}
        >
          All Categories
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryFilter(c.id)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              categoryFilter === c.id
                ? "border-accent bg-accent-soft text-rose"
                : "border-border bg-surface text-text-muted"
            )}
          >
            {c.name} ({c.kind})
          </button>
        ))}
      </div>

      {filteredRecords.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="No financial records yet"
          description="Start by configuring your own categories & custom fields, then add records."
          action={
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setConfigOpen(true)}>
                Configure Categories
              </Button>
              <Button size="sm" onClick={() => openRecordModal()}>
                Add Record
              </Button>
            </div>
          }
        />
      ) : view === "table" ? (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-xs text-text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                {fieldDefs.map((f) => (
                  <th key={f.id} className="px-4 py-3 font-medium">
                    {f.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredRecords.map((r) => {
                const cat = r.category_id ? categoryMap.get(r.category_id) : undefined;
                return (
                  <tr key={r.id} className="hover:bg-surface-elevated">
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-text-muted">
                      {formatISTDate(r.record_date, "d MMM yyyy")}
                    </td>
                    <td className="px-4 py-3 font-medium text-text">
                      {r.title}
                      {r.notes ? (
                        <p className="text-[11px] font-normal text-text-subtle">{r.notes}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      {cat ? <Badge variant="accent">{cat.name}</Badge> : <Badge>Uncategorized</Badge>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-text">
                      ₹{Number(r.amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                    </td>
                    {fieldDefs.map((f) => (
                      <td key={f.id} className="px-4 py-3 text-xs text-text-muted">
                        {String(r.custom_values?.[f.field_key] ?? "—")}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openRecordModal(r)}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteRecord(r.id)}
                          className="text-danger hover:bg-danger/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRecords.map((r) => {
            const cat = r.category_id ? categoryMap.get(r.category_id) : undefined;
            return (
              <Card key={r.id}>
                <CardHeader>
                  <div>
                    <Badge variant="accent">{cat?.name || "Uncategorized"}</Badge>
                    <CardTitle className="mt-2">{r.title}</CardTitle>
                    <CardDescription>{formatISTDate(r.record_date, "d MMM yyyy")}</CardDescription>
                  </div>
                  <p className="font-serif text-xl font-semibold text-rose">
                    ₹{Number(r.amount).toLocaleString("en-IN")}
                  </p>
                </CardHeader>
                <CardContent>
                  {r.notes ? <p className="text-xs text-text-muted">{r.notes}</p> : null}
                  {fieldDefs.map((f) =>
                    r.custom_values?.[f.field_key] ? (
                      <p key={f.id} className="text-xs text-text-muted">
                        <strong>{f.label}:</strong> {String(r.custom_values[f.field_key])}
                      </p>
                    ) : null
                  )}
                  <div className="flex justify-end gap-1 pt-2">
                    <Button size="sm" variant="ghost" onClick={() => openRecordModal(r)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      onClick={() => deleteRecord(r.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const catRecords = records.filter((r) => r.category_id === cat.id);
            const sum = catRecords.reduce((acc, r) => acc + Number(r.amount), 0);
            return (
              <Card key={cat.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{cat.name}</CardTitle>
                    <CardDescription>{cat.kind}</CardDescription>
                  </div>
                  <Badge variant="muted">{catRecords.length} entries</Badge>
                </CardHeader>
                <CardContent>
                  <p className="font-serif text-2xl font-semibold text-rose">
                    ₹{sum.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add/Edit Record Modal */}
      <Modal
        open={recordModalOpen}
        onClose={() => setRecordModalOpen(false)}
        title={editingRecord ? "Edit Financial Record" : "Add Financial Record"}
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div>
            <Label htmlFor="fin-title">Title</Label>
            <Input
              id="fin-title"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="fin-amt">Amount</Label>
              <Input
                id="fin-amt"
                type="number"
                step="0.01"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="fin-date">Date (IST)</Label>
              <Input
                id="fin-date"
                type="date"
                value={recDate}
                onChange={(e) => setRecDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <Label htmlFor="fin-cat">Category</Label>
            <Select
              id="fin-cat"
              value={recCategoryId}
              onChange={(e) => setRecCategoryId(e.target.value)}
            >
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.kind})
                </option>
              ))}
            </Select>
          </div>
          {fieldDefs.map((f) => (
            <div key={f.id}>
              <Label htmlFor={`cf-${f.id}`}>{f.label}</Label>
              {f.field_type === "select" ? (
                <Select
                  id={`cf-${f.id}`}
                  value={recCustomValues[f.field_key] || ""}
                  onChange={(e) =>
                    setRecCustomValues((prev) => ({ ...prev, [f.field_key]: e.target.value }))
                  }
                >
                  <option value="">Select...</option>
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id={`cf-${f.id}`}
                  type={f.field_type === "number" ? "number" : f.field_type === "date" ? "date" : "text"}
                  value={recCustomValues[f.field_key] || ""}
                  onChange={(e) =>
                    setRecCustomValues((prev) => ({ ...prev, [f.field_key]: e.target.value }))
                  }
                />
              )}
            </div>
          ))}
          <div>
            <Label htmlFor="fin-notes">Notes</Label>
            <Textarea
              id="fin-notes"
              value={recNotes}
              onChange={(e) => setRecNotes(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setRecordModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Record</Button>
          </div>
        </form>
      </Modal>

      {/* Configure Categories & Custom Fields Modal */}
      <Modal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        title="Configure Finance Workspace"
        description="Create your own financial categories and custom fields."
        maxWidth="lg"
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <h4 className="font-serif text-base font-semibold text-text">Financial Categories</h4>
            <form onSubmit={handleAddCategory} className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name (e.g., Research Grant, Groceries)"
              />
              <Select
                value={newCatKind}
                onChange={(e) => setNewCatKind(e.target.value as FinanceCategory["kind"])}
                className="sm:w-36"
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
                <option value="savings">Savings</option>
                <option value="investment">Investment</option>
                <option value="custom">Custom</option>
              </Select>
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {categories.map((c) => (
                <Badge key={c.id} variant="accent" className="py-1">
                  {c.name} ({c.kind})
                  <button
                    type="button"
                    onClick={() => deleteCategory(c.id)}
                    aria-label={`Remove ${c.name}`}
                    className="ml-1 text-danger hover:underline"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h4 className="font-serif text-base font-semibold text-text">Custom Fields</h4>
            <form onSubmit={handleAddCustomField} className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  placeholder="Field label (e.g., Payment Mode, Account)"
                />
                <Select
                  value={newFieldType}
                  onChange={(e) =>
                    setNewFieldType(e.target.value as FinanceFieldDef["field_type"])
                  }
                  className="sm:w-36"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                  <option value="select">Dropdown</option>
                </Select>
                <Button type="submit" size="sm">
                  Add Field
                </Button>
              </div>
              {newFieldType === "select" ? (
                <Input
                  value={newFieldOptions}
                  onChange={(e) => setNewFieldOptions(e.target.value)}
                  placeholder="Comma-separated options (e.g., UPI, Card, Bank)"
                />
              ) : null}
            </form>
            <div className="flex flex-wrap gap-2">
              {fieldDefs.map((f) => (
                <Badge key={f.id} variant="muted" className="py-1">
                  {f.label} ({f.field_type})
                  <button
                    type="button"
                    onClick={() => deleteCustomField(f.id)}
                    aria-label={`Remove ${f.label}`}
                    className="ml-1 text-danger hover:underline"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
