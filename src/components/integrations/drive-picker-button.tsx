"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ExternalLink, FolderOpen, Link2, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import type { DriveFileLink } from "@/types/database";

interface DriveApiFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink: string;
  iconLink?: string;
}

export function DrivePickerButton({
  userId,
  entityType,
  entityId,
  onLinked,
  label = "Link Drive File",
}: {
  userId: string;
  entityType: string;
  entityId: string;
  onLinked?: (link: DriveFileLink) => void;
  label?: string;
}) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("connected");
  const [files, setFiles] = useState<DriveApiFile[]>([]);

  const fetchFiles = async (qStr = query) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/google-drive/files?q=${encodeURIComponent(qStr)}`);
      const data = await res.json();
      setStatus(data.status || "disconnected");
      setFiles(data.files || []);
    } catch {
      notify({ title: "Could not reach Google Drive", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  const handleOpen = () => {
    setOpen(true);
    void fetchFiles("");
  };

  const linkFile = async (file: DriveApiFile) => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("drive_file_links")
      .insert({
        user_id: userId,
        entity_type: entityType,
        entity_id: entityId,
        drive_file_id: file.id,
        file_name: file.name,
        mime_type: file.mimeType || "",
        web_view_link: file.webViewLink,
        icon_link: file.iconLink || "",
      })
      .select("*")
      .single();

    if (error) {
      notify({ title: "Could not link Drive file", description: error.message, type: "error" });
      return;
    }
    if (data && onLinked) onLinked(data as DriveFileLink);
    notify({ title: "Drive file linked", description: file.name, type: "success" });
    setOpen(false);
  };

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={handleOpen}>
        <FolderOpen className="h-3.5 w-3.5" />
        {label}
      </Button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Link Google Drive File"
        description="Attach a document or image from your connected Google Drive."
        maxWidth="lg"
      >
        {status !== "connected" ? (
          <div className="space-y-3 rounded-2xl border border-border bg-surface-elevated p-5 text-center">
            <p className="text-sm font-medium text-text">
              {status === "revoked" || status === "expired"
                ? "Your Google Drive authorization expired or was revoked."
                : "Google Drive is not connected yet."}
            </p>
            <p className="text-xs text-text-muted">
              Connect or re-authorize Google Drive in Settings &amp; Integrations.
            </p>
            <Link href="/settings#google-drive">
              <Button size="sm">Go to Google Drive Settings</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-text-subtle" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Drive files by name..."
                  className="pl-9"
                />
              </div>
              <Button type="button" size="sm" onClick={() => fetchFiles(query)}>
                Search
              </Button>
            </div>

            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-rose" />
              </div>
            ) : files.length === 0 ? (
              <p className="py-6 text-center text-xs text-text-muted">No matching Drive files found.</p>
            ) : (
              <ul className="max-h-72 space-y-2 overflow-y-auto">
                {files.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2 hover:bg-surface-elevated"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-text">{f.name}</p>
                      <p className="truncate text-[11px] text-text-subtle">{f.mimeType}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <a
                        href={f.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1.5 text-text-muted hover:bg-surface-muted"
                        aria-label={`Open ${f.name}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      <Button type="button" size="sm" variant="secondary" onClick={() => linkFile(f)}>
                        <Link2 className="h-3.5 w-3.5" /> Link
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
