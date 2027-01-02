export const MANIFESTATION_BUCKET = "vision-board-uploads";
export const MAX_MANIFESTATION_FILE_SIZE = 50 * 1024 * 1024;
export const ALLOWED_MANIFESTATION_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface ManifestationVersion {
  id: string;
  user_id: string;
  title: string;
  description: string;
  storage_path: string;
  original_file_name: string;
  mime_type: (typeof ALLOWED_MANIFESTATION_TYPES)[number];
  file_size: number;
  is_favorite: boolean;
  uploaded_at: string;
}

export interface LegacyVisionItem {
  id: string;
  title: string;
  category: string;
  inspirational_text: string;
  image_url: string;
  created_at: string;
}

export function validateManifestationFile(file: File): string | null {
  if (!ALLOWED_MANIFESTATION_TYPES.includes(file.type as (typeof ALLOWED_MANIFESTATION_TYPES)[number])) {
    return "Choose a JPG, PNG, or WebP image.";
  }
  if (file.size > MAX_MANIFESTATION_FILE_SIZE) {
    return "The image must be 50 MB or smaller.";
  }
  if (file.size === 0) return "This image file is empty.";
  return null;
}

export function safeManifestationFileName(name: string): string {
  const cleaned = name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return cleaned.slice(-120) || "manifestation-image";
}

export function formatManifestationDate(value: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
