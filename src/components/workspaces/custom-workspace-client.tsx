"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Layers,
  Plus,
  Search,
  Settings2,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  CustomFieldDefinition,
  Workspace,
  WorkspaceItem,
  WorkspaceSection,
} from "@/types/database";

export function CustomWorkspaceClient({
  userId,
  initialWorkspace,
  initialSections,
  initialItems,
}: {
  userId: string;
  initialWorkspace: Workspace;
  initialSections: WorkspaceSection[];
  initialItems: WorkspaceItem[];
}) {
  const { notify } = useToast();
  const [workspace, setWorkspace] = useState<Workspace>(initialWorkspace);
  const [sections, setSections] = useState<WorkspaceSection[]>(initialSections);
  const [items, setItems] = useState<WorkspaceItem[]>(initialItems);
  const [search, setSearch] = useState("");

  // Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemTitle, setItemTitle] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemSectionId, setItemSectionId] = useState("");
  const [itemCat, setItemCat] = useState("");
  const [itemCustomValues, setItemCustomValues] = useState<Record<string, string>>({});

  // Customize Modal (Sections, Categories, Custom Fields, Layout)
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<CustomFieldDefinition["type"]>("text");

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.description.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("workspace_items")
      .insert({
        user_id: userId,
        workspace_id: workspace.id,
        section_id: itemSectionId || null,
        title: itemTitle.trim(),
        description: itemDesc.trim(),
        category: itemCat.trim(),
        custom_values: itemCustomValues,
      })
      .select("*")
      .single();

    if (!error && data) {
      setItems((prev) => [data as WorkspaceItem, ...prev]);
      setItemTitle("");
      setItemDesc("");
      setItemCustomValues({});
      setItemModalOpen(false);
      notify({ title: "Item added", type: "success" });
    }
  };

  const deleteItem = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("workspace_items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("workspace_sections")
      .insert({
        user_id: userId,
        workspace_id: workspace.id,
        title: newSectionTitle.trim(),
        sort_order: sections.length + 1,
      })
      .select("*")
      .single();
    if (!error && data) {
      setSections((prev) => [...prev, data as WorkspaceSection]);
      setNewSectionTitle("");
      notify({ title: "Section added", type: "success" });
    }
  };

  const moveSection = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    const reordered = copy.map((s, i) => ({ ...s, sort_order: i + 1 }));
    setSections(reordered);

    const supabase = createClient();
    if (!supabase) return;
    await Promise.all(
      reordered.map((s) =>
        supabase.from("workspace_sections").update({ sort_order: s.sort_order }).eq("id", s.id)
      )
    );
  };

  const deleteSection = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("workspace_sections").delete().eq("id", id);
    if (!error) setSections((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategory.trim()) return;
    const nextCats = Array.from(
      new Set([...(workspace.custom_categories || []), newCategory.trim()])
    );
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from("workspaces")
      .update({ custom_categories: nextCats })
      .eq("id", workspace.id);
    if (!error) {
      setWorkspace((w) => ({ ...w, custom_categories: nextCats }));
      setNewCategory("");
    }
  };

  const handleAddCustomField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldLabel.trim()) return;
    const key = newFieldLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const nextFields: CustomFieldDefinition[] = [
      ...(workspace.custom_fields || []),
      { key, label: newFieldLabel.trim(), type: newFieldType },
    ];
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from("workspaces")
      .update({ custom_fields: nextFields })
      .eq("id", workspace.id);
    if (!error) {
      setWorkspace((w) => ({ ...w, custom_fields: nextFields }));
      setNewFieldLabel("");
    }
  };

  const changeLayout = async (mode: Workspace["layout_mode"]) => {
    setWorkspace((w) => ({ ...w, layout_mode: mode }));
    const supabase = createClient();
    if (supabase) {
      await supabase.from("workspaces").update({ layout_mode: mode }).eq("id", workspace.id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">{workspace.name}</h1>
          <p className="text-xs text-text-muted">
            Custom workspace with configurable sections, categories, custom fields &amp; layout.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setCustomModalOpen(true)}>
            <Settings2 className="h-4 w-4" /> Customize Sections &amp; Fields
          </Button>
          <Button size="sm" onClick={() => setItemModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Item
          </Button>
        </div>
      </div>

      {/* Workspace-specific search & layout */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-text-subtle" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search inside ${workspace.name}...`}
            className="pl-10"
          />
        </div>
        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          {(["grid", "list", "split"] as Workspace["layout_mode"][]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => changeLayout(m)}
              className={cn(
                "rounded-lg px-3 py-1 text-xs font-medium capitalize",
                workspace.layout_mode === m ? "bg-accent-soft text-rose" : "text-text-muted"
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Sections + Items */}
      {sections.length > 0 ? (
        <div
          className={cn(
            workspace.layout_mode === "grid"
              ? "grid grid-cols-1 gap-4 md:grid-cols-2"
              : "space-y-4"
          )}
        >
          {sections.map((sec) => {
            const secItems = filteredItems.filter((i) => i.section_id === sec.id);
            return (
              <Card key={sec.id}>
                <CardHeader>
                  <div>
                    <CardTitle>{sec.title}</CardTitle>
                    <CardDescription>{secItems.length} items</CardDescription>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setItemSectionId(sec.id);
                      setItemModalOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </Button>
                </CardHeader>
                <CardContent>
                  {secItems.length === 0 ? (
                    <p className="text-xs text-text-muted">No items in this section yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {secItems.map((it) => (
                        <li
                          key={it.id}
                          className="flex items-start justify-between gap-2 rounded-xl border border-border bg-surface-elevated p-3"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-text">{it.title}</span>
                              {it.category ? <Badge variant="accent">{it.category}</Badge> : null}
                            </div>
                            {it.description ? (
                              <p className="text-xs text-text-muted">{it.description}</p>
                            ) : null}
                            {(workspace.custom_fields || []).map((f) =>
                              it.custom_values?.[f.key] ? (
                                <p key={f.key} className="text-[11px] text-text-subtle">
                                  <strong>{f.label}:</strong> {String(it.custom_values[f.key])}
                                </p>
                              ) : null
                            )}
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteItem(it.id)}
                            className="text-danger hover:bg-danger/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}

      {/* Unsectioned Items */}
      {filteredItems.filter((i) => !i.section_id).length === 0 && sections.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={`${workspace.name} is ready`}
          description="Add custom sections, categories, and fields, or create your first item."
          action={
            <Button size="sm" onClick={() => setItemModalOpen(true)}>
              Add First Item
            </Button>
          }
        />
      ) : (
        <div
          className={cn(
            workspace.layout_mode === "grid"
              ? "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              : "space-y-3"
          )}
        >
          {filteredItems
            .filter((i) => !i.section_id)
            .map((it) => (
              <Card key={it.id}>
                <CardHeader>
                  <div>
                    {it.category ? <Badge variant="accent">{it.category}</Badge> : null}
                    <CardTitle className="mt-1">{it.title}</CardTitle>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => deleteItem(it.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </CardHeader>
                <CardContent>
                  {it.description ? (
                    <p className="text-xs text-text-muted">{it.description}</p>
                  ) : null}
                  {(workspace.custom_fields || []).map((f) =>
                    it.custom_values?.[f.key] ? (
                      <p key={f.key} className="text-xs text-text-subtle">
                        <strong>{f.label}:</strong> {String(it.custom_values[f.key])}
                      </p>
                    ) : null
                  )}
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      {/* Add Item Modal */}
      <Modal open={itemModalOpen} onClose={() => setItemModalOpen(false)} title="Add Workspace Item">
        <form onSubmit={handleAddItem} className="space-y-4">
          <div>
            <Label htmlFor="wi-title">Title</Label>
            <Input
              id="wi-title"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              required
            />
          </div>
          {sections.length > 0 ? (
            <div>
              <Label htmlFor="wi-sec">Section</Label>
              <Select
                id="wi-sec"
                value={itemSectionId}
                onChange={(e) => setItemSectionId(e.target.value)}
              >
                <option value="">General</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div>
            <Label htmlFor="wi-cat">Category</Label>
            <Input
              id="wi-cat"
              value={itemCat}
              onChange={(e) => setItemCat(e.target.value)}
              list="ws-cat-list"
            />
            <datalist id="ws-cat-list">
              {(workspace.custom_categories || []).map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          {(workspace.custom_fields || []).map((f) => (
            <div key={f.key}>
              <Label htmlFor={`wcf-${f.key}`}>{f.label}</Label>
              <Input
                id={`wcf-${f.key}`}
                type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"}
                value={itemCustomValues[f.key] || ""}
                onChange={(e) =>
                  setItemCustomValues((prev) => ({ ...prev, [f.key]: e.target.value }))
                }
              />
            </div>
          ))}
          <div>
            <Label htmlFor="wi-desc">Description</Label>
            <Textarea
              id="wi-desc"
              value={itemDesc}
              onChange={(e) => setItemDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Item</Button>
          </div>
        </form>
      </Modal>

      {/* Customize Sections / Categories / Fields Modal */}
      <Modal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        title={`Customize ${workspace.name}`}
        maxWidth="lg"
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <h4 className="font-serif text-base font-semibold">Sections</h4>
            <form onSubmit={handleAddSection} className="flex gap-2">
              <Input
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="New section title..."
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
            <div className="space-y-1.5">
              {sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                >
                  <span>{sec.title}</span>
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={idx === 0}
                      onClick={() => moveSection(idx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={idx === sections.length - 1}
                      onClick={() => moveSection(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-danger"
                      onClick={() => deleteSection(sec.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <h4 className="font-serif text-base font-semibold">Custom Categories</h4>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <Input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Add category..."
              />
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {(workspace.custom_categories || []).map((c) => (
                <Badge key={c} variant="accent">
                  {c}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-border pt-4">
            <h4 className="font-serif text-base font-semibold">Custom Fields</h4>
            <form onSubmit={handleAddCustomField} className="flex gap-2">
              <Input
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="Field label..."
              />
              <Select
                value={newFieldType}
                onChange={(e) => setNewFieldType(e.target.value as CustomFieldDefinition["type"])}
                className="w-32"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
              </Select>
              <Button type="submit" size="sm">
                Add
              </Button>
            </form>
            <div className="flex flex-wrap gap-1.5">
              {(workspace.custom_fields || []).map((f) => (
                <Badge key={f.key} variant="muted">
                  {f.label} ({f.type})
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
