"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImagePlus,
  LockKeyhole,
  Maximize2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/providers/toast-provider";
import {
  formatManifestationDate,
  MANIFESTATION_BUCKET,
  safeManifestationFileName,
  validateManifestationFile,
  type LegacyVisionItem,
  type ManifestationVersion,
} from "@/lib/vision-board";

interface VisionBoardWorkspaceProps {
  userId: string;
  initialVersions: ManifestationVersion[];
  storageReady: boolean;
  legacyItems: LegacyVisionItem[];
}

const pastelNotes = [
  { label: "Research & PhD", detail: "Publish 2 SCI papers", tone: "bg-[#f3eafa]" },
  { label: "Creator goals", detail: "Grow every platform", tone: "bg-[#fdeaf1]" },
  { label: "Financial growth", detail: "Earn ₹10 lakhs+", tone: "bg-[#fff0df]" },
  { label: "Life & family", detail: "Travel, give, and grow", tone: "bg-[#e8f5ed]" },
];

export function VisionBoardWorkspace({
  userId,
  initialVersions,
  storageReady,
  legacyItems,
}: VisionBoardWorkspaceProps) {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [versions, setVersions] = useState(initialVersions);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<ManifestationVersion | null>(null);
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftPreview, setDraftPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    setVersions(initialVersions);
  }, [initialVersions]);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    if (!supabase || initialVersions.length === 0) return;

    Promise.all(
      initialVersions.map(async (version) => {
        const { data, error } = await supabase.storage
          .from(MANIFESTATION_BUCKET)
          .createSignedUrl(version.storage_path, 60 * 60);
        return error || !data ? null : [version.id, data.signedUrl] as const;
      })
    ).then((entries) => {
      if (!active) return;
      setImageUrls((current) => ({
        ...current,
        ...Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => entry !== null)),
      }));
    });

    return () => {
      active = false;
    };
  }, [initialVersions]);

  useEffect(() => {
    if (!draftFile) {
      setDraftPreview("");
      return;
    }
    const url = URL.createObjectURL(draftFile);
    setDraftPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draftFile]);

  const featured = useMemo(
    () => versions.find((version) => version.is_favorite) || versions[0] || null,
    [versions]
  );

  const resetDraft = () => {
    setDraftFile(null);
    setDraftTitle("");
    setDraftDescription("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const chooseFile = (file?: File) => {
    if (!file) return;
    const validation = validateManifestationFile(file);
    if (validation) {
      notify({ title: validation, type: "error" });
      return;
    }
    setDraftFile(file);
    setDraftTitle(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };

  const uploadVersion = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draftFile || !draftTitle.trim()) return;
    const supabase = createClient();
    if (!supabase) {
      notify({ title: "Storage is not configured for this planner.", type: "error" });
      return;
    }

    setUploading(true);
    const path = userId + "/" + crypto.randomUUID() + "-" + safeManifestationFileName(draftFile.name);
    const { error: uploadError } = await supabase.storage
      .from(MANIFESTATION_BUCKET)
      .upload(path, draftFile, { cacheControl: "3600", contentType: draftFile.type, upsert: false });

    if (uploadError) {
      setUploading(false);
      notify({
        title: storageReady ? "Image upload failed" : "Private image storage is awaiting setup approval",
        description: uploadError.message,
        type: "error",
      });
      return;
    }

    const { data, error } = await supabase
      .from("vision_board_versions")
      .insert({
        user_id: userId,
        title: draftTitle.trim(),
        description: draftDescription.trim(),
        storage_path: path,
        original_file_name: draftFile.name,
        mime_type: draftFile.type,
        file_size: draftFile.size,
      })
      .select("*")
      .single();

    if (error || !data) {
      await supabase.storage.from(MANIFESTATION_BUCKET).remove([path]);
      setUploading(false);
      notify({ title: "Could not save this version", description: error?.message, type: "error" });
      return;
    }

    const created = data as ManifestationVersion;
    const { data: signed } = await supabase.storage
      .from(MANIFESTATION_BUCKET)
      .createSignedUrl(created.storage_path, 60 * 60);
    setVersions((current) => [created, ...current]);
    if (signed) setImageUrls((current) => ({ ...current, [created.id]: signed.signedUrl }));
    resetDraft();
    setUploading(false);
    notify({ title: "New manifestation version saved", type: "success" });
  };

  const makeFavorite = async (version: ManifestationVersion) => {
    const supabase = createClient();
    if (!supabase || version.is_favorite) return;
    setBusyId(version.id);
    const previous = versions.find((item) => item.is_favorite);
    if (previous) {
      const { error } = await supabase
        .from("vision_board_versions")
        .update({ is_favorite: false })
        .eq("id", previous.id)
        .eq("user_id", userId);
      if (error) {
        setBusyId(null);
        notify({ title: "Could not update the featured image", description: error.message, type: "error" });
        return;
      }
    }
    const { error } = await supabase
      .from("vision_board_versions")
      .update({ is_favorite: true })
      .eq("id", version.id)
      .eq("user_id", userId);
    if (error) {
      setBusyId(null);
      notify({ title: "Could not feature this version", description: error.message, type: "error" });
      return;
    }
    setVersions((current) => current.map((item) => ({ ...item, is_favorite: item.id === version.id })));
    setBusyId(null);
  };

  const deleteVersion = async (version: ManifestationVersion) => {
    if (!window.confirm("Delete this manifestation version? This cannot be undone.")) return;
    const supabase = createClient();
    if (!supabase) return;
    setBusyId(version.id);
    const { error } = await supabase
      .from("vision_board_versions")
      .delete()
      .eq("id", version.id)
      .eq("user_id", userId);
    if (error) {
      setBusyId(null);
      notify({ title: "Could not delete this version", description: error.message, type: "error" });
      return;
    }
    const { error: storageError } = await supabase.storage
      .from(MANIFESTATION_BUCKET)
      .remove([version.storage_path]);
    setVersions((current) => current.filter((item) => item.id !== version.id));
    setImageUrls((current) => {
      const next = { ...current };
      delete next[version.id];
      return next;
    });
    if (selected?.id === version.id) setSelected(null);
    setBusyId(null);
    notify({
      title: storageError ? "Version record deleted; private file cleanup needs attention" : "Version deleted",
      type: storageError ? "error" : "success",
    });
  };

  const openVersion = (version: ManifestationVersion) => setSelected(version);
  const selectedIndex = selected ? versions.findIndex((item) => item.id === selected.id) : -1;

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-8">
      <header className="relative overflow-hidden rounded-[2rem] border border-[#f1dce6] bg-gradient-to-br from-[#fff0f4] via-[#f5efff] to-[#fff1e7] px-6 py-8 shadow-soft sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/45 blur-2xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3 py-1 text-xs font-semibold text-[#a65f82]">
              <Sparkles className="h-3.5 w-3.5" /> Mahi&apos;s 2027 • Manifestation gallery
            </span>
            <h1 className="font-heading text-3xl font-extrabold tracking-tight text-[#633c55] sm:text-4xl">
              My Manifestations 2027 <span aria-hidden="true">✨</span>
            </h1>
            <p className="mt-2 text-sm text-[#806c7b] sm:text-base">
              Everything I dream of is slowly becoming my reality.
            </p>
          </div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#b86e91] px-5 py-3 text-sm font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-[#a65f82] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a65f82]"
          >
            <ImagePlus className="h-4 w-4" /> Add a new version
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => chooseFile(event.target.files?.[0])}
          />
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pastelNotes.map((note) => (
          <div key={note.label} className={note.tone + " rounded-2xl border border-white/80 px-4 py-3 shadow-sm"}>
            <p className="text-xs font-bold uppercase tracking-wide text-[#8a6379]">{note.label}</p>
            <p className="mt-1 font-heading text-base font-bold text-[#65475a]">{note.detail}</p>
          </div>
        ))}
      </section>

      {!storageReady ? (
        <div className="flex items-start gap-3 rounded-2xl border border-[#eadcc7] bg-[#fff8eb] p-4 text-sm text-[#80684a]">
          <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Private image storage is not enabled yet.</p>
            <p className="mt-1">Your existing Vision Board content remains untouched. Uploading and version history will activate after you approve the separate Supabase storage migration.</p>
          </div>
        </div>
      ) : null}

      {featured ? (
        <section className="overflow-hidden rounded-[1.75rem] border border-[#f0dce5] bg-white shadow-card">
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#b47794]">Your featured manifestation</p>
              <h2 className="mt-1 font-heading text-xl font-extrabold text-[#65475a]">{featured.title}</h2>
              {featured.description ? <p className="mt-1 text-sm text-text-muted">{featured.description}</p> : null}
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0c9] px-3 py-1.5 text-xs font-bold text-[#9a7130]">
              <Star className="h-3.5 w-3.5 fill-current" /> Featured
            </span>
          </div>
          {imageUrls[featured.id] ? (
            <button type="button" onClick={() => openVersion(featured)} className="group relative block w-full overflow-hidden bg-[#f8f1f5]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrls[featured.id]} alt={featured.title} className="mx-auto max-h-[680px] w-full object-contain transition duration-500 group-hover:scale-[1.01]" />
              <span className="absolute bottom-4 right-4 rounded-full bg-white/90 p-2 text-[#87536e] shadow"><Maximize2 className="h-4 w-4" /></span>
            </button>
          ) : (
            <div className="flex min-h-56 items-center justify-center bg-gradient-to-br from-[#fff2f6] to-[#f1edff] text-sm text-[#9b8292]">
              <ImagePlus className="mr-2 h-5 w-5" /> Image preview will appear when its private URL is available.
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-[1.75rem] border border-dashed border-[#e6cbd8] bg-white/75 px-6 py-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#fceaf1] text-[#ae6d8c]"><ImagePlus className="h-7 w-7" /></div>
          <h2 className="mt-4 font-heading text-xl font-extrabold text-[#65475a]">Your manifestation gallery starts here</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-text-muted">Keep every version of your vision board as a separate upload. Nothing replaces an earlier image.</p>
          <button type="button" onClick={() => inputRef.current?.click()} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#b86e91] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#a65f82]"><Plus className="h-4 w-4" /> Choose an image</button>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-heading text-2xl font-extrabold text-[#65475a]">Previous versions</h2>
            <p className="mt-1 text-sm text-text-muted">Every upload is kept as its own version, with its original image quality.</p>
          </div>
          <span className="rounded-full bg-[#fceaf1] px-3 py-1 text-xs font-bold text-[#a65f82]">{versions.length} saved</span>
        </div>
        {versions.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {versions.map((version, index) => (
              <article key={version.id} className="group overflow-hidden rounded-2xl border border-[#efdee6] bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-card">
                <button type="button" onClick={() => openVersion(version)} className="relative block aspect-[3/4] w-full overflow-hidden bg-[#f8f1f5]">
                  {imageUrls[version.id] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imageUrls[version.id]} alt={version.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  ) : <div className="flex h-full items-center justify-center text-[#b99bad]"><ImagePlus className="h-8 w-8" /></div>}
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-1 text-[10px] font-bold text-[#8d5b76]">Version {versions.length - index}</span>
                  {version.is_favorite ? <span className="absolute right-2 top-2 rounded-full bg-[#fff0c9] p-1.5 text-[#a4772d]"><Star className="h-3 w-3 fill-current" /></span> : null}
                </button>
                <div className="space-y-2 p-3">
                  <p className="truncate text-sm font-bold text-[#65475a]">{version.title}</p>
                  <p className="text-[10px] text-text-subtle">{formatManifestationDate(version.uploaded_at)} IST</p>
                  <div className="flex items-center justify-between gap-1">
                    <button type="button" disabled={busyId === version.id || version.is_favorite} onClick={() => makeFavorite(version)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#a65f82] hover:bg-[#fceaf1] disabled:opacity-40"><Heart className="h-3.5 w-3.5" /> Feature</button>
                    <button type="button" disabled={busyId === version.id} onClick={() => deleteVersion(version)} aria-label={"Delete " + version.title} className="rounded-lg p-1.5 text-text-subtle hover:bg-red-50 hover:text-red-600 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-white/70 px-4 py-5 text-sm text-text-muted">No uploaded versions yet.</p>
        )}
      </section>

      {legacyItems.length ? (
        <details className="rounded-2xl border border-[#eadfe6] bg-white/70 p-4">
          <summary className="cursor-pointer list-none font-heading text-base font-bold text-[#76566b]">Earlier saved Vision Board entries ({legacyItems.length})</summary>
          <p className="mt-2 text-xs text-text-muted">These are your original entries. They have not been changed or removed.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {legacyItems.map((item) => (
              <div key={item.id} className="flex items-start gap-3 rounded-xl bg-[#fff8fb] p-3">
                {item.image_url ? <img src={item.image_url} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-[#f4eaf2] text-[#ae7c9a]"><Sparkles className="h-5 w-5" /></div>}
                <div className="min-w-0"><p className="truncate text-sm font-semibold text-[#65475a]">{item.title || item.category}</p><p className="line-clamp-2 text-xs text-text-muted">{item.inspirational_text}</p></div>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {draftFile ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#322334]/55 p-4 backdrop-blur-sm">
          <form onSubmit={uploadVersion} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/70 bg-[#fffdfd] p-5 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <div><p className="text-xs font-bold uppercase tracking-wider text-[#b47794]">New version</p><h2 className="font-heading text-xl font-extrabold text-[#65475a]">Add to my gallery</h2></div>
              <button type="button" onClick={resetDraft} aria-label="Close upload dialog" className="rounded-full p-2 text-text-muted hover:bg-[#fceaf1]"><X className="h-5 w-5" /></button>
            </div>
            {draftPreview ? <img src={draftPreview} alt="Selected upload preview" className="mt-4 max-h-64 w-full rounded-2xl bg-[#f8f1f5] object-contain" /> : null}
            <label className="mt-4 block text-xs font-bold text-[#76566b]" htmlFor="manifestation-title">Title</label>
            <input id="manifestation-title" value={draftTitle} onChange={(event) => setDraftTitle(event.target.value)} required maxLength={120} className="mt-1 w-full rounded-xl border border-[#ead9e2] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#c783a1] focus:ring-2 focus:ring-[#f5dce7]" />
            <label className="mt-3 block text-xs font-bold text-[#76566b]" htmlFor="manifestation-description">Description (optional)</label>
            <textarea id="manifestation-description" value={draftDescription} onChange={(event) => setDraftDescription(event.target.value)} rows={2} maxLength={500} className="mt-1 w-full resize-y rounded-xl border border-[#ead9e2] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#c783a1] focus:ring-2 focus:ring-[#f5dce7]" />
            <p className="mt-2 text-[11px] text-text-subtle">{draftFile.name} • {(draftFile.size / (1024 * 1024)).toFixed(1)} MB • Original dimensions and quality are preserved.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={resetDraft} className="rounded-xl px-4 py-2 text-sm font-semibold text-text-muted hover:bg-surface-muted">Cancel</button>
              <button type="submit" disabled={uploading || !storageReady} className="inline-flex items-center gap-2 rounded-xl bg-[#b86e91] px-4 py-2 text-sm font-bold text-white hover:bg-[#a65f82] disabled:cursor-not-allowed disabled:opacity-50">
                {uploading ? "Uploading…" : <><Check className="h-4 w-4" /> Save new version</>}
              </button>
            </div>
            {!storageReady ? <p className="mt-3 text-xs text-[#9a7130]">Saving will be enabled after the private Supabase storage migration is approved and applied.</p> : null}
          </form>
        </div>
      ) : null}

      {selected && imageUrls[selected.id] ? (
        <div className="fixed inset-0 z-[80] flex flex-col bg-[#17121b]/95 p-3 text-white sm:p-5" role="dialog" aria-modal="true" aria-label={selected.title}>
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setSelected(null)} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-2 text-sm hover:bg-white/20"><X className="h-4 w-4" /> Close</button>
            <p className="truncate text-sm font-semibold">{selected.title}</p>
            <a href={imageUrls[selected.id]} download={selected.original_file_name} className="rounded-full bg-white/10 p-2.5 hover:bg-white/20" aria-label="Download image"><ArrowDownToLine className="h-4 w-4" /></a>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center py-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrls[selected.id]} alt={selected.title} className="max-h-full max-w-full select-none object-contain" />
          </div>
          <div className="flex items-center justify-center gap-5 pb-2">
            <button type="button" disabled={selectedIndex <= 0} onClick={() => setSelected(versions[selectedIndex - 1])} className="rounded-full bg-white/10 p-2 disabled:opacity-30" aria-label="Previous version"><ChevronLeft className="h-5 w-5" /></button>
            <span className="text-xs text-white/70">{selectedIndex + 1} of {versions.length}</span>
            <button type="button" disabled={selectedIndex >= versions.length - 1} onClick={() => setSelected(versions[selectedIndex + 1])} className="rounded-full bg-white/10 p-2 disabled:opacity-30" aria-label="Next version"><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
