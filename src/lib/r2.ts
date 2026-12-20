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
  folder: "products" | "vendors" | "bank-slips",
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
