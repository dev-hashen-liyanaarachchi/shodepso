import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

interface R2ListResult {
  objects: { key: string }[];
  truncated?: boolean;
  cursor?: string;
}

interface R2BucketLike {
  list: (options?: { prefix?: string; cursor?: string }) => Promise<R2ListResult>;
  delete: (keys: string | string[]) => Promise<void>;
}

const ALLOWED_PREFIXES = ["products/", "vendors/", "bank-slips/", "requests/"];

function isSafeKey(key: string): boolean {
  if (!key || key.includes("..")) return false;
  return ALLOWED_PREFIXES.some((p) => key.startsWith(p));
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      keys?: string[];
      prefix?: string;
    };

    const { env } = await getCloudflareContext({ async: true });
    const bucket = (env as unknown as { SHODEPSO_MEDIA?: R2BucketLike })
      ?.SHODEPSO_MEDIA;

    if (!bucket) {
      return NextResponse.json(
        { skipped: true, reason: "R2 binding SHODEPSO_MEDIA unavailable" },
        { status: 200 }
      );
    }

    const keysToDelete = new Set<string>();

    // Collect explicit keys
    if (Array.isArray(body.keys)) {
      for (const raw of body.keys) {
        const clean = String(raw || "").replace(/^\/+/, "");
        if (isSafeKey(clean)) keysToDelete.add(clean);
      }
    }

    // Collect all objects matching a safe folder prefix (e.g. products/{product_id}/)
    if (body.prefix) {
      const cleanPrefix = String(body.prefix).replace(/^\/+/, "");
      if (isSafeKey(cleanPrefix)) {
        let cursor: string | undefined = undefined;
        do {
          const listed = await bucket.list({ prefix: cleanPrefix, cursor });
          for (const obj of listed.objects || []) {
            if (isSafeKey(obj.key)) keysToDelete.add(obj.key);
          }
          cursor = listed.truncated ? listed.cursor : undefined;
        } while (cursor);
      }
    }

    const finalKeys = Array.from(keysToDelete);
    if (finalKeys.length > 0) {
      await bucket.delete(finalKeys);
    }

    return NextResponse.json({
      ok: true,
      deletedCount: finalKeys.length,
      deletedKeys: finalKeys,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "R2 delete failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
