// A Mulher de Aço TV: what the YouTube player says about the broadcast. Messages as the real player sent them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { liveState, LIVE_EMBED, SUBSCRIBE_URL, CHANNEL_ID, PLAYER_ORIGIN } from "../../src/lib/youtube";

test("on air: the player delivers the broadcast's own video", () => {
  assert.equal(liveState(JSON.stringify({ event: "initialDelivery", info: { videoData: { video_id: "gCNeDWCI0vo", isPlayable: true, isLive: false } } })), "on");
});
test("off air: the player keeps the placeholder id and then errors", () => {
  assert.equal(liveState(JSON.stringify({ event: "initialDelivery", info: { videoData: { video_id: "live_stream", isPlayable: false, errorCode: "auth" } } })), null);
  assert.equal(liveState(JSON.stringify({ event: "onError", info: 150 })), "off");
});
test("anything else is ignored", () => {
  for (const x of ["", "x", "{}", "null", JSON.stringify({ event: "onReady" }), JSON.stringify({ info: { videoData: { video_id: "", isPlayable: true } } }), { event: "onError" }, undefined]) assert.equal(liveState(x), null);
});
test("the channel is the official one, on the privacy-enhanced player", () => {
  assert.equal(CHANNEL_ID, "UCn83kicn7c8BO3JNUsdQZmQ");
  assert.ok(LIVE_EMBED.startsWith(PLAYER_ORIGIN + "/embed/live_stream?channel=" + CHANNEL_ID));
  assert.ok(SUBSCRIBE_URL.endsWith("sub_confirmation=1"));
});
