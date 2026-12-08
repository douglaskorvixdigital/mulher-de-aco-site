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

// One list for every platform: live first, then replays from the newest.
import { BROADCASTS, orderBroadcasts, watchUrl, embedUrl, thumbUrl, type Broadcast } from "../../src/lib/broadcasts";
const b = (p: Partial<Broadcast>): Broadcast => ({ platform: "facebook", id: "1", title: "t", summary: "s", startedAt: "2026-12-01T00:00:00Z", shape: "landscape", ...p });

test("a live Facebook broadcast comes first, then replays of both platforms from the newest", () => {
  const list = [
    b({ id: "fb-old", startedAt: "2026-12-01T10:00:00Z" }),
    b({ platform: "youtube", id: "yt-mid", startedAt: "2026-12-03T10:00:00Z" }),
    b({ id: "fb-live", startedAt: "2026-11-01T10:00:00Z", live: true }),
    b({ id: "fb-new", startedAt: "2026-12-05T10:00:00Z" }),
  ];
  assert.deepEqual(orderBroadcasts(list).map((x) => x.id), ["fb-live", "fb-new", "yt-mid", "fb-old"]);
  assert.deepEqual(list.map((x) => x.id), ["fb-old", "yt-mid", "fb-live", "fb-new"], "the list itself is not reordered");
});
test("the ten La Milla Llanera lives are kept, newest first, all replays", () => {
  const ordered = orderBroadcasts(BROADCASTS);
  assert.equal(BROADCASTS.filter((x) => x.event === "La Milla Llanera at Candelaria Arena" && x.reporter === "Maria Lucia Vieira").length, 10);
  assert.equal(ordered[0].id, "1376845211082921");
  assert.equal(ordered.at(-1)!.id, "2400006147418402");
  assert.ok(BROADCASTS.every((x) => !x.live && x.title && Number.isFinite(Date.parse(x.startedAt))));
  assert.equal(new Set(BROADCASTS.map((x) => x.id)).size, BROADCASTS.length);
});
test("every broadcast links to its platform and plays in that platform's player", () => {
  const fb = b({ id: "123" }), yt = b({ platform: "youtube", id: "abc" });
  assert.equal(watchUrl(fb), "https://www.facebook.com/atletamoraes/videos/123/");
  assert.ok(embedUrl(fb).startsWith("https://www.facebook.com/plugins/video.php?href=" + encodeURIComponent(watchUrl(fb))));
  assert.equal(watchUrl(yt), "https://www.youtube.com/watch?v=abc");
  assert.ok(embedUrl(yt).startsWith("https://www.youtube-nocookie.com/embed/abc"));
  assert.equal(watchUrl(b({ url: "https://www.facebook.com/other/videos/9/" })), "https://www.facebook.com/other/videos/9/");
});
test("every replay has a still: a saved frame for Facebook, YouTube's own thumbnail", async () => {
  const { existsSync } = await import("node:fs");
  for (const x of BROADCASTS.filter((y) => y.platform === "facebook" && !y.thumb)) assert.ok(existsSync("public" + thumbUrl(x)), thumbUrl(x));
  assert.equal(thumbUrl(b({ platform: "youtube", id: "abc" })), "https://i.ytimg.com/vi/abc/hqdefault.jpg");
  assert.equal(thumbUrl(b({ thumb: "/x.jpg" })), "/x.jpg");
});
