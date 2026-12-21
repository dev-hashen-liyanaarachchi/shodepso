import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

interface R2BucketLike {
  put: (
    key: string,
    value: ArrayBuffer | Uint8Array | ReadableStream | string,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    }
  ) => Promise<unknown>;
}

const ALLOWED_FOLDERS = new Set([
  "products",
  "vendors",
  "bank-slips",
  "requests",
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const folder = String(formData.get("folder") || "products");
    const entityId = String(formData.get("entityId") || "").replace(
      /[^a-zA-Z0-9_-]/g,
      ""
    );

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_FOLDERS.has(folder)) {
      return NextResponse.json({ error: "Invalid upload folder" }, { status: 400 });
    }
    if (!entityId) {
      return NextResponse.json(
        { error: "Missing record ID (entityId) for R2 key path" },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 10MB limit" },
        { status: 400 }
      );
    }

    const ext =
      file.name
        .split(".")
        .pop()
        ?.toLowerCase()
        .replace(/[^a-z0-9]/g, "") || "webp";
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const objectKey = `${folder}/${entityId}/${uniqueSuffix}.${ext}`;
    const contentType = file.type || "application/octet-stream";

    // Access native Cloudflare Workers R2 bucket binding (SHODEPSO_MEDIA)
    const { env } = await getCloudflareContext({ async: true });
    const bucket = (env as unknown as { SHODEPSO_MEDIA?: R2BucketLike })
      ?.SHODEPSO_MEDIA;

    if (!bucket) {
      return NextResponse.json(
        {
          error:
            "R2 bucket binding SHODEPSO_MEDIA is not available in this runtime. Deploy on Cloudflare Workers or run via `npm run cf:preview`.",
        },
        { status: 500 }
      );
    }

    const buffer = await file.arrayBuffer();
    await bucket.put(objectKey, buffer, {
      httpMetadata: {
        contentType,
        cacheControl: "public, max-age=31536000, immutable",
      },
    });

    return NextResponse.json({
      key: objectKey,
      url: `/api/media/${objectKey}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
