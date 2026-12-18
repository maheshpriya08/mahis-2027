"use client";

import React, { useMemo, useState } from "react";
import {
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { cn } from "@/lib/utils";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { DrivePickerButton } from "@/components/integrations/drive-picker-button";
import type { DriveFileLink, VisionBoard, VisionItem } from "@/types/database";

export function VisionBoardClient({
  userId,
  initialBoards,
  initialItems,
  initialDriveLinks,
}: {
  userId: string;
  initialBoards: VisionBoard[];
  initialItems: VisionItem[];
  initialDriveLinks: DriveFileLink[];
}) {
  const { notify } = useToast();
  const [boards, setBoards] = useState<VisionBoard[]>(initialBoards);
  const [items, setItems] = useState<VisionItem[]>(initialItems);
  const [driveLinks, setDriveLinks] = useState<DriveFileLink[]>(initialDriveLinks);
  const [selectedBoardId, setSelectedBoardId] = useState<string>(initialBoards[0]?.id || "");
  const [categoryFilter, setCategoryFilter] = useState("All");

  // Board Modal
  const [boardModalOpen, setBoardModalOpen] = useState(false);
  const [boardTitle, setBoardTitle] = useState("");
  const [boardDesc, setBoardDesc] = useState("");
  const [boardLayout, setBoardLayout] = useState<VisionBoard["layout_mode"]>("masonry");

  // Item Modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<VisionItem | null>(null);
  const [itemTitle, setItemTitle] = useState("");
  const [itemCategory, setItemCategory] = useState("Career");
  const [itemText, setItemText] = useState("");
  const [itemImageUrl, setItemImageUrl] = useState("");
  const [itemSpan, setItemSpan] = useState<VisionItem["span_size"]>("md");

  const activeBoard = useMemo(
    () => boards.find((b) => b.id === selectedBoardId) || boards[0] || null,
    [boards, selectedBoardId]
  );

  const boardItems = useMemo(() => {
    if (!activeBoard) return [];
    return items
      .filter((i) => i.board_id === activeBoard.id)
      .filter((i) => categoryFilter === "All" || i.category === categoryFilter)
      .sort((a, b) => a.sort_order - b.sort_order);
  }, [items, activeBoard, categoryFilter]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    items
      .filter((i) => activeBoard && i.board_id === activeBoard.id)
      .forEach((i) => set.add(i.category));
    return Array.from(set);
  }, [items, activeBoard]);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!boardTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    const { data, error } = await supabase
      .from("vision_boards")
      .insert({
        user_id: userId,
        title: boardTitle.trim(),
        description: boardDesc.trim(),
        layout_mode: boardLayout,
      })
      .select("*")
      .single();

    if (!error && data) {
      const created = data as VisionBoard;
      setBoards((prev) => [...prev, created]);
      setSelectedBoardId(created.id);
      setBoardTitle("");
      setBoardDesc("");
      setBoardModalOpen(false);
      notify({ title: "Vision board created", type: "success" });
    }
  };

  const changeBoardLayout = async (mode: VisionBoard["layout_mode"]) => {
    if (!activeBoard) return;
    setBoards((prev) =>
      prev.map((b) => (b.id === activeBoard.id ? { ...b, layout_mode: mode } : b))
    );
    const supabase = createClient();
    if (supabase) {
      await supabase
        .from("vision_boards")
        .update({ layout_mode: mode })
        .eq("id", activeBoard.id);
    }
  };

  const openItemModal = (item?: VisionItem) => {
    if (item) {
      setEditingItem(item);
      setItemTitle(item.title);
      setItemCategory(item.category);
      setItemText(item.inspirational_text);
      setItemImageUrl(item.image_url);
      setItemSpan(item.span_size);
    } else {
      setEditingItem(null);
      setItemTitle("");
      setItemCategory("Growth");
      setItemText("");
      setItemImageUrl("");
      setItemSpan("md");
    }
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBoard) return;
    if (!itemTitle.trim() && !itemText.trim() && !itemImageUrl.trim()) {
      notify({ title: "Add a title, text, or image URL", type: "error" });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    const payload = {
      user_id: userId,
      board_id: activeBoard.id,
      title: itemTitle.trim(),
      category: itemCategory.trim() || "Dream",
      inspirational_text: itemText.trim(),
      image_url: itemImageUrl.trim(),
      span_size: itemSpan,
      sort_order: editingItem ? editingItem.sort_order : boardItems.length + 1,
    };

    if (editingItem) {
      const { data, error } = await supabase
        .from("vision_items")
        .update(payload)
        .eq("id", editingItem.id)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) =>
          prev.map((x) => (x.id === editingItem.id ? (data as VisionItem) : x))
        );
        notify({ title: "Vision item updated", type: "success" });
      }
    } else {
      const { data, error } = await supabase
        .from("vision_items")
        .insert(payload)
        .select("*")
        .single();
      if (!error && data) {
        setItems((prev) => [...prev, data as VisionItem]);
        notify({ title: "Vision item added", type: "success" });
      }
    }
    setItemModalOpen(false);
  };

  const deleteItem = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("vision_items").delete().eq("id", id);
    if (!error) setItems((prev) => prev.filter((x) => x.id !== id));
  };

  const deleteBoard = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("vision_boards").delete().eq("id", id);
    if (!error) {
      const remaining = boards.filter((b) => b.id !== id);
      setBoards(remaining);
      setSelectedBoardId(remaining[0]?.id || "");
      notify({ title: "Vision board deleted", type: "info" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Vision Board</h1>
          <p className="text-xs text-text-muted">
            Create custom 2027 boards with inspirational notes, imagery, layouts &amp; Google Drive
            files.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setBoardModalOpen(true)}>
            <Plus className="h-4 w-4" /> New Board
          </Button>
          {activeBoard ? (
            <Button size="sm" onClick={() => openItemModal()}>
              <Plus className="h-4 w-4" /> Add Vision Card
            </Button>
          ) : null}
        </div>
      </div>

      {boards.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Create your first 2027 Vision Board"
          description="Organize your aspirations visually with custom boards, categories, and Drive files."
          action={
            <Button size="sm" onClick={() => setBoardModalOpen(true)}>
              Create Vision Board
            </Button>
          }
        />
      ) : (
        <>
          {/* Board Switcher + Layout Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3">
            <div className="flex flex-wrap gap-1.5">
              {boards.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setSelectedBoardId(b.id);
                    setCategoryFilter("All");
                  }}
                  className={cn(
                    "rounded-xl px-3 py-1.5 text-xs font-medium transition-colors",
                    activeBoard?.id === b.id
                      ? "bg-accent-soft text-rose"
                      : "text-text-muted hover:bg-surface-muted"
                  )}
                >
                  {b.title}
                </button>
              ))}
            </div>

            {activeBoard ? (
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-xl border border-border p-0.5">
                  {(["masonry", "grid", "spotlight"] as VisionBoard["layout_mode"][]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => changeBoardLayout(mode)}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize",
                          activeBoard.layout_mode === mode
                            ? "bg-accent-soft text-rose"
                            : "text-text-muted"
                        )}
                      >
                        {mode}
                      </button>
                    )
                  )}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => deleteBoard(activeBoard.id)}
                  className="text-danger hover:bg-danger/10"
                  aria-label="Delete board"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </div>

          {/* Category Filter */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategoryFilter(c)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium",
                  categoryFilter === c
                    ? "border-accent bg-accent-soft text-rose"
                    : "border-border bg-surface text-text-muted"
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {boardItems.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="This board is empty"
              description="Add inspirational quotes, images, or link documents from Google Drive."
              action={
                <Button size="sm" onClick={() => openItemModal()}>
                  Add First Vision Item
                </Button>
              }
            />
          ) : (
            <div
              className={cn(
                activeBoard?.layout_mode === "masonry"
                  ? "columns-1 gap-4 space-y-4 sm:columns-2 lg:columns-3"
                  : activeBoard?.layout_mode === "spotlight"
                  ? "grid grid-cols-1 gap-4 lg:grid-cols-2"
                  : "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              )}
            >
              {boardItems.map((item, idx) => {
                const links = driveLinks.filter(
                  (l) => l.entity_type === "vision_item" && l.entity_id === item.id
                );
                return (
                  <Card
                    key={item.id}
                    className={cn(
                      "break-inside-avoid overflow-hidden p-0",
                      activeBoard?.layout_mode === "spotlight" &&
                        idx === 0 &&
                        "lg:col-span-2"
                    )}
                  >
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_url}
                        alt={item.title || "Vision board image"}
                        className="max-h-64 w-full object-cover"
                      />
                    ) : null}
                    <div className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="accent">{item.category}</Badge>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" onClick={() => openItemModal(item)}>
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
                      {item.title ? <CardTitle>{item.title}</CardTitle> : null}
                      {item.inspirational_text ? (
                        <CardDescription className="text-sm text-text-muted">
                          {item.inspirational_text}
                        </CardDescription>
                      ) : null}

                      {/* Linked Google Drive files */}
                      {links.length > 0 ? (
                        <div className="space-y-1 pt-1">
                          {links.map((lnk) => (
                            <a
                              key={lnk.id}
                              href={lnk.web_view_link}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs text-rose hover:bg-accent-soft/50"
                            >
                              <span className="truncate">{lnk.file_name}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      ) : null}

                      <div className="pt-1">
                        <DrivePickerButton
                          userId={userId}
                          entityType="vision_item"
                          entityId={item.id}
                          onLinked={(lnk) => setDriveLinks((prev) => [...prev, lnk])}
                        />
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* New Board Modal */}
      <Modal
        open={boardModalOpen}
        onClose={() => setBoardModalOpen(false)}
        title="Create Vision Board"
      >
        <form onSubmit={handleCreateBoard} className="space-y-4">
          <div>
            <Label htmlFor="vb-title">Board Title</Label>
            <Input
              id="vb-title"
              value={boardTitle}
              onChange={(e) => setBoardTitle(e.target.value)}
              placeholder="2027 Dream Life / Research & Academic Vision"
              required
            />
          </div>
          <div>
            <Label htmlFor="vb-desc">Description</Label>
            <Textarea
              id="vb-desc"
              value={boardDesc}
              onChange={(e) => setBoardDesc(e.target.value)}
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="vb-layout">Layout Style</Label>
            <Select
              id="vb-layout"
              value={boardLayout}
              onChange={(e) => setBoardLayout(e.target.value as VisionBoard["layout_mode"])}
            >
              <option value="masonry">Masonry</option>
              <option value="grid">Uniform Grid</option>
              <option value="spotlight">Spotlight</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setBoardModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              <LayoutGrid className="h-4 w-4" /> Create Board
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit Vision Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? "Edit Vision Item" : "Add Vision Card"}
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div>
            <Label htmlFor="vi-title">Title</Label>
            <Input
              id="vi-title"
              value={itemTitle}
              onChange={(e) => setItemTitle(e.target.value)}
              placeholder="Publish Q1 Journal Paper"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="vi-cat">Category</Label>
              <Input
                id="vi-cat"
                value={itemCategory}
                onChange={(e) => setItemCategory(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="vi-span">Card Size</Label>
              <Select
                id="vi-span"
                value={itemSpan}
                onChange={(e) => setItemSpan(e.target.value as VisionItem["span_size"])}
              >
                <option value="sm">Compact</option>
                <option value="md">Standard</option>
                <option value="lg">Featured</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="vi-text">Inspirational Text</Label>
            <Textarea
              id="vi-text"
              value={itemText}
              onChange={(e) => setItemText(e.target.value)}
              rows={3}
            />
          </div>
          <div>
            <Label htmlFor="vi-img">Image URL (optional)</Label>
            <Input
              id="vi-img"
              type="url"
              value={itemImageUrl}
              onChange={(e) => setItemImageUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Card</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
