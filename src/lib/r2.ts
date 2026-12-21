import { R2_PUBLIC_URL } from "./supabase/config";

/**
 * Cloudflare R2 ID-Based Media Helper
 *
 * Supabase tables store the clean R2 object key linked directly to the record UUID:
 * - Products:   products/{product_id}/{file_id}.webp  -> https://cdn.shodepso.com/products/{product_id}/...
 * - Vendors:    vendors/{vendor_id}/{file_id}.webp    -> https://cdn.shodepso.com/vendors/{vendor_id}/...
 * - Bank Slips: bank-slips/{order_id}/{file_id}.jpg   -> /api/media/bank-slips/{order_id}/...
 */
export function resolveMediaUrl(keyOrUrl?: string | null): string {
  if (!keyOrUrl) return "/shodepso-logo.png";
  if (
    keyOrUrl.startsWith("http://") ||
    keyOrUrl.startsWith("https://") ||
    keyOrUrl.startsWith("/")
  ) {
    return keyOrUrl;
  }

  const cleanKey = keyOrUrl.replace(/^\/+/, "");

  // Serve bank transfer receipts through Worker API route; public catalog media via cdn.shodepso.com
  if (cleanKey.startsWith("bank-slips/")) {
    return `/api/media/${cleanKey}`;
  }

  if (R2_PUBLIC_URL) {
    return `${R2_PUBLIC_URL.replace(/\/+$/, "")}/${cleanKey}`;
  }

  return `/api/media/${cleanKey}`;
}

export async function uploadFileToR2(
  file: File,
  folder: "products" | "vendors" | "bank-slips" | "requests",
  entityId: string
): Promise<{ key: string; url: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);
  formData.append("entityId", entityId);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as {
    key?: string;
    url?: string;
    error?: string;
  };

  if (!res.ok || !data.key) {
    throw new Error(data.error || "Failed to upload file to Cloudflare R2");
  }

  return {
    key: data.key,
    url: resolveMediaUrl(data.key),
  };
}

export async function deleteFilesFromR2(options: {
  keys?: string[];
  prefix?: string;
}): Promise<{ ok: boolean; deletedCount: number }> {
  try {
    const res = await fetch("/api/media/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(options),
    });
    if (!res.ok) return { ok: false, deletedCount: 0 };
    const data = (await res.json()) as { ok?: boolean; deletedCount?: number };
    return {
      ok: Boolean(data.ok),
      deletedCount: Number(data.deletedCount || 0),
    };
  } catch {
    return { ok: false, deletedCount: 0 };
  }
}
