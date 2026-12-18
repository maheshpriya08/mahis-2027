"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import { getWorkspaceHref } from "@/lib/navigation";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { Input, Label, Select } from "@/components/ui/input";
import type { Workspace } from "@/types/database";

const ICON_OPTIONS = [
  "Sparkles",
  "Heart",
  "GraduationCap",
  "BookOpen",
  "Wallet",
  "Activity",
  "Library",
  "Compass",
  "Layers",
];

export function WorkspacesManagerClient({
  userId,
  initialWorkspaces,
}: {
  userId: string;
  initialWorkspaces: Workspace[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Workspace | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Sparkles");
  const [layoutMode, setLayoutMode] = useState<Workspace["layout_mode"]>("grid");

  const openModal = (ws?: Workspace) => {
    if (ws) {
      setEditing(ws);
      setName(ws.name);
      setIcon(ws.icon);
      setLayoutMode(ws.layout_mode);
    } else {
      setEditing(null);
      setName("");
      setIcon("Sparkles");
      setLayoutMode("grid");
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    if (editing) {
      const { data, error } = await supabase
        .from("workspaces")
        .update({ name: name.trim(), icon, layout_mode: layoutMode })
        .eq("id", editing.id)
        .select("*")
        .single();
      if (!error && data) {
        setWorkspaces((prev) =>
          prev.map((w) => (w.id === editing.id ? (data as Workspace) : w))
        );
        notify({ title: "Workspace updated", type: "success" });
        router.refresh();
      }
    } else {
      const baseSlug = name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const slug = `${baseSlug || "workspace"}-${Date.now().toString(36).slice(-4)}`;
      const nextOrder =
        workspaces.length > 0 ? Math.max(...workspaces.map((w) => w.sort_order)) + 1 : 1;

      const { data, error } = await supabase
        .from("workspaces")
        .insert({
          user_id: userId,
          slug,
          name: name.trim(),
          module_type: "custom",
          icon,
          layout_mode: layoutMode,
          sort_order: nextOrder,
          is_visible: true,
        })
        .select("*")
        .single();

      if (!error && data) {
        setWorkspaces((prev) => [...prev, data as Workspace]);
        notify({ title: "Workspace created", type: "success" });
        router.refresh();
      }
    }
    setModalOpen(false);
  };

  const toggleVisibility = async (ws: Workspace) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = !ws.is_visible;
    const { error } = await supabase
      .from("workspaces")
      .update({ is_visible: next })
      .eq("id", ws.id);
    if (!error) {
      setWorkspaces((prev) =>
        prev.map((w) => (w.id === ws.id ? { ...w, is_visible: next } : w))
      );
      router.refresh();
    }
  };

  const moveOrder = async (idx: number, delta: -1 | 1) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= workspaces.length) return;
    const copy = [...workspaces];
    const [item] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, item);
    const reordered = copy.map((w, i) => ({ ...w, sort_order: i + 1 }));
    setWorkspaces(reordered);

    const supabase = createClient();
    if (!supabase) return;
    await Promise.all(
      reordered.map((w) =>
        supabase.from("workspaces").update({ sort_order: w.sort_order }).eq("id", w.id)
      )
    );
    router.refresh();
  };

  const deleteWorkspace = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from("workspaces").delete().eq("id", id);
    if (!error) {
      setWorkspaces((prev) => prev.filter((w) => w.id !== id));
      notify({ title: "Workspace deleted", type: "info" });
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-text">Customize Workspaces</h1>
          <p className="text-xs text-text-muted">
            Create, rename, reorder, hide, or delete workspaces. Changes persist across devices.
          </p>
        </div>
        <Button size="sm" onClick={() => openModal()}>
          <Plus className="h-4 w-4" /> Create Workspace
        </Button>
      </div>

      <div className="space-y-3">
        {workspaces.map((ws, idx) => (
          <Card key={ws.id} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>{ws.name}</CardTitle>
                <Badge variant="accent">{ws.module_type}</Badge>
                <Badge variant="muted">Layout: {ws.layout_mode}</Badge>
                {!ws.is_visible ? <Badge variant="warning">Hidden</Badge> : null}
              </div>
              <CardDescription>Route: {getWorkspaceHref(ws)}</CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Link href={ws.module_type === "custom" ? `/workspaces/${ws.slug}` : getWorkspaceHref(ws)}>
                <Button size="icon" variant="ghost" aria-label={`Open ${ws.name}`}>
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </Link>
              <Button
                size="icon"
                variant="ghost"
                disabled={idx === 0}
                onClick={() => moveOrder(idx, -1)}
                aria-label="Move up"
              >
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                disabled={idx === workspaces.length - 1}
                onClick={() => moveOrder(idx, 1)}
                aria-label="Move down"
              >
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => toggleVisibility(ws)}
                aria-label={ws.is_visible ? "Hide workspace" : "Show workspace"}
              >
                {ws.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="ghost" onClick={() => openModal(ws)}>
                <Edit3 className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => deleteWorkspace(ws.id)}
                className="text-danger hover:bg-danger/10"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Workspace" : "Create Custom Workspace"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <Label htmlFor="ws-name">Workspace Name</Label>
            <Input
              id="ws-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Conferences, Creative Writing, Grants..."
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ws-icon">Icon</Label>
              <Select id="ws-icon" value={icon} onChange={(e) => setIcon(e.target.value)}>
                {ICON_OPTIONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label htmlFor="ws-layout">Layout Mode</Label>
              <Select
                id="ws-layout"
                value={layoutMode}
                onChange={(e) => setLayoutMode(e.target.value as Workspace["layout_mode"])}
              >
                <option value="grid">Grid</option>
                <option value="list">List</option>
                <option value="split">Split</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Workspace</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
