import assert from "node:assert/strict";
import test from "node:test";
import { playerPhotoContentType, playerPhotoKey } from "./player-photo-storage";

test("player photos are stored in the account's workspace", () => {
  assert.notEqual(playerPhotoKey(10, "photo"), playerPhotoKey(11, "photo"));
  assert.match(playerPhotoKey(10, "photo"), /^goals-conceded\/workspaces\/10\/player-photos\//);
});

test("only supported image signatures are accepted", () => {
  assert.equal(playerPhotoContentType(Uint8Array.from([0xff, 0xd8, 0xff])), "image/jpeg");
  assert.equal(playerPhotoContentType(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])), "image/png");
  assert.equal(playerPhotoContentType(new TextEncoder().encode("RIFF1234WEBP")), "image/webp");
  assert.equal(playerPhotoContentType(new TextEncoder().encode("<script>alert(1)</script>")), null);
});
