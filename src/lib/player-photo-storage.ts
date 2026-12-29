export const MAX_PLAYER_PHOTO_BYTES = 3 * 1024 * 1024;

export function playerPhotoKey(workspaceId: number | string, id: string) {
  return `goals-conceded/workspaces/${workspaceId}/player-photos/${id}`;
}

export function teamBadgeKey(workspaceId: number | string, id: string) {
  return `goals-conceded/workspaces/${workspaceId}/team-badges/${id}`;
}

export function playerPhotoContentType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return "image/png";
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}
