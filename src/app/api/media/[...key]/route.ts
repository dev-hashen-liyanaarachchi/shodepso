import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

interface R2ObjectBodyLike {
  arrayBuffer: () => Promise<ArrayBuffer>;
  httpMetadata?: {
    contentType?: string;
    cacheControl?: string;
  };
  httpEtag?: string;
}

interface R2BucketLike {
  get: (key: string) => Promise<R2ObjectBodyLike | null>;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ key: string[] }> }
) {
  try {
    const { key } = await context.params;
    const objectKey = key.join("/");

    if (!objectKey || objectKey.includes("..")) {
      return NextResponse.json({ error: "Invalid media key" }, { status: 400 });
    }

    const { env } = await getCloudflareContext({ async: true });
    const bucket = (env as unknown as { SHODEPSO_MEDIA?: R2BucketLike })
      ?.SHODEPSO_MEDIA;

    if (!bucket) {
      return NextResponse.json(
        { error: "R2 binding SHODEPSO_MEDIA unavailable" },
        { status: 500 }
      );
    }

    const object = await bucket.get(objectKey);
    if (!object) {
      return NextResponse.json({ error: "Object not found" }, { status: 404 });
    }

    const body = await object.arrayBuffer();
    const headers = new Headers();
    headers.set(
      "Content-Type",
      object.httpMetadata?.contentType || "application/octet-stream"
    );
    headers.set(
      "Cache-Control",
      object.httpMetadata?.cacheControl || "public, max-age=31536000, immutable"
    );
    if (object.httpEtag) {
      headers.set("ETag", object.httpEtag);
    }

    return new NextResponse(body, { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load media";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
