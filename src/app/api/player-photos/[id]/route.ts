import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createMediaPlaybackUrl } from "@/lib/media-r2";
import { playerPhotoKey } from "@/lib/player-photo-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user || user.mustChangePassword) return new NextResponse(null, { status: 401 });
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(params.id)) return new NextResponse(null, { status: 404 });
    const object = await fetch(createMediaPlaybackUrl(playerPhotoKey(user.workspaceId, params.id)), { cache: "no-store" });
    if (!object.ok || !object.body) return new NextResponse(null, { status: 404 });
    const contentType = object.headers.get("content-type") || "application/octet-stream";
    if (!["image/jpeg", "image/png", "image/webp"].includes(contentType)) return new NextResponse(null, { status: 415 });
    return new NextResponse(object.body, { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new NextResponse(null, { status: 500 });
  }
}
