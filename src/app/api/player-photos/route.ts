import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createMediaUploadUrl } from "@/lib/media-r2";
import { MAX_PLAYER_PHOTO_BYTES, playerPhotoContentType, playerPhotoKey } from "@/lib/player-photo-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || user.mustChangePassword) return NextResponse.json({ error: "Inicia sessão novamente antes de carregar a foto." }, { status: 401 });
    const form = await request.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") return NextResponse.json({ error: "Seleciona uma fotografia." }, { status: 400 });
    if (file.size === 0 || file.size > MAX_PLAYER_PHOTO_BYTES) return NextResponse.json({ error: "A fotografia é demasiado grande. Tenta uma imagem mais pequena." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const contentType = playerPhotoContentType(bytes);
    if (!contentType) return NextResponse.json({ error: "Formato não suportado. Usa uma fotografia JPG, PNG ou WebP." }, { status: 400 });
    const id = randomUUID();
    const response = await fetch(createMediaUploadUrl(playerPhotoKey(user.workspaceId, id)), {
      method: "PUT", headers: { "Content-Type": contentType }, body: bytes, cache: "no-store"
    });
    if (!response.ok) {
      console.error("[player-photo-upload] R2 status", response.status);
      return NextResponse.json({ error: "Não foi possível guardar a foto na cloud. Verifica a configuração do armazenamento." }, { status: 502 });
    }
    return NextResponse.json({ path: `/api/player-photos/${id}` }, { status: 201 });
  } catch (error) {
    console.error("[player-photo-upload]", error instanceof Error ? error.message : "unexpected error");
    return NextResponse.json({ error: "Não foi possível guardar a foto na cloud. Verifica a configuração do armazenamento." }, { status: 500 });
  }
}
