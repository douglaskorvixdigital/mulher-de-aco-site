// Unit tests for the content-management upgrade: ordering, safe rendering, validation, podcast
// links, return paths and the Wix Stores product mapping. Pure functions only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { arrange, labelledLinks, youtubeEmbed, isHttps, podcastLinks, podcastAudio, eventFormat, eventOrganizer, dateLabel } from "../../src/lib/live";
import { renderBlocks, plainText } from "../../src/lib/blocks";
import { clean, safeReturn } from "../../src/lib/validate";
import { MODULES } from "../../src/lib/modules";
import { cleanProduct, createPayload, updatePayload, descriptionNodes, descriptionText, toForm, arrangeProducts, editability } from "../../src/lib/product-input";

// ── display order ────────────────────────────────────────────────────────────────────────────
test("display order first (lower first), then by date, newest first", () => {
  const list = [
    { _id: "a", publishAt: "2026-01-01" },
    { _id: "b", publishAt: "2026-03-01" },
    { _id: "c", publishAt: "2025-01-01", order: 2 },
    { _id: "d", publishAt: "2025-06-01", order: 1 },
  ];
  assert.deepEqual(arrange(list, "publishAt").map((i) => i._id), ["d", "c", "b", "a"]);
  assert.deepEqual(arrange(list.slice(0, 2), "publishAt", 1).map((i) => i._id), ["a", "b"], "upcoming events: soonest first");
});

// ── article rendering ────────────────────────────────────────────────────────────────────────
test("lists and subheadings render, and everything stays escaped", () => {
  const html = renderBlocks({ blocks: [
    { t: "h3", text: "Sub <script>" },
    { t: "ul", items: ["**One**", "<img src=x onerror=alert(1)>", ""] },
    { t: "ol", items: ["[link](javascript:alert(1))"] },
  ] });
  assert.match(html, /<h3>Sub &lt;script&gt;<\/h3>/);
  assert.match(html, /<ul><li><strong>One<\/strong><\/li><li>&lt;img src=x onerror=alert\(1\)&gt;<\/li><\/ul>/);
  assert.match(html, /<ol><li><a href="#">link<\/a>/, "javascript: links are neutralised");
  assert.ok(!/href="javascript/i.test(html));
  assert.ok(!/<script|onerror=alert\(1\)>/.test(html.replace(/&lt;img src=x onerror=alert\(1\)&gt;/, "")));
  assert.equal(plainText({ blocks: [{ t: "ul", items: ["a", "b"] }] }), "a b");
});

test("block validation keeps only known blocks and safe image sources", () => {
  const out = clean(MODULES.stories, { title: "T", slug: "t", byline: "M", body: { blocks: [
    { t: "p", text: "ok" },
    { t: "script", text: "x" },
    { t: "image", src: "javascript:alert(1)" },
    { t: "image", src: "https://static.wixstatic.com/media/a.jpg", alt: "A", onload: "x" },
    { t: "ul", items: ["one", "", "two"] },
  ] } });
  assert.deepEqual(out.body.blocks, [
    { t: "p", text: "ok" },
    { t: "image", src: "https://static.wixstatic.com/media/a.jpg", alt: "A", caption: "", credit: "" },
    { t: "ul", items: ["one", "two"] },
  ]);
});

test("galleries accept media-library images only; select fields accept listed options only", () => {
  assert.deepEqual(clean(MODULES.events, { gallery: ["https://static.wixstatic.com/a.jpg", "wix:image://v1/b.jpg"] }, { partial: true }).gallery, ["https://static.wixstatic.com/a.jpg", "wix:image://v1/b.jpg"]);
  assert.throws(() => clean(MODULES.events, { gallery: ["javascript:alert(1)"] }, { partial: true }), /media library/);
  assert.throws(() => clean(MODULES.events, { format: "teleport" }, { partial: true }), /choose one of the options/);
  assert.equal(clean(MODULES.events, { format: "hybrid" }, { partial: true }).format, "hybrid");
});

test("podcast: audio must be https or a media-library file; required fields enforced", () => {
  assert.throws(() => clean(MODULES.podcasts, { slug: "x" }), /Podcast title is required/);
  assert.throws(() => clean(MODULES.podcasts, { audioFile: "javascript:alert(1)" }, { partial: true }), /media library/);
  assert.throws(() => clean(MODULES.podcasts, { spotifyUrl: "ftp://x" }, { partial: true }), /https/);
  const ok = clean(MODULES.podcasts, { title: "Ep 1", slug: "ep-1", audioFile: "https://static.wixstatic.com/mp3/a.mp3", episodeNumber: "3" });
  assert.equal(ok.episodeNumber, 3);
});

// ── podcasts on the public site ──────────────────────────────────────────────────────────────
test("podcast links: fixed services first, then labelled extras; non-https dropped", () => {
  const links = podcastLinks({ spotifyUrl: "https://open.spotify.com/x", appleUrl: "http://insecure", otherLinks: "Deezer | https://deezer.com/x\nBad | javascript:alert(1)\nhttps://castbox.fm/y" });
  assert.deepEqual(links, [
    { label: "Spotify", url: "https://open.spotify.com/x" },
    { label: "Deezer", url: "https://deezer.com/x" },
    { label: "castbox.fm", url: "https://castbox.fm/y" },
  ]);
  assert.deepEqual(labelledLinks(""), []);
  assert.equal(podcastAudio({ audioFile: "", audioUrl: "https://host/a.mp3" }), "https://host/a.mp3");
  assert.equal(podcastAudio({ audioFile: "javascript:x" }), null);
});

test("YouTube links become privacy-enhanced embeds; anything else does not", () => {
  assert.equal(youtubeEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(youtubeEmbed("https://youtu.be/dQw4w9WgXcQ?t=3"), "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(youtubeEmbed("https://evil.example/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(youtubeEmbed("https://www.youtube.com/watch?v=<script>"), null);
  assert.equal(isHttps("javascript:alert(1)"), false);
});

test("event format falls back to the old online tick; unknown time zones don't crash dates", () => {
  assert.equal(eventFormat({ isOnline: true }), "online");
  assert.equal(eventFormat({ format: "hybrid", isOnline: true }), "hybrid");
  assert.equal(eventFormat({}), "in-person");
  assert.equal(dateLabel("2026-11-26T12:00:00Z", "Not/AZone"), "26 November 2026");
});

test("event organizer: the one named on the event, never the magazine by default", () => {
  assert.deepEqual(eventOrganizer({ organizer: " CRDS Eventos Angola " }), { organizer: { "@type": "Organization", name: "CRDS Eventos Angola" } });
  assert.deepEqual(eventOrganizer({}), {});
  assert.deepEqual(eventOrganizer({ organizer: "  " }), {});
});

test("return paths: only paths on this site", () => {
  assert.equal(safeReturn("/magazine"), "/magazine");
  assert.equal(safeReturn("/events#podcast"), "/events#podcast");
  for (const bad of ["//evil.example", "https://evil.example", "/\\evil.example", "javascript:alert(1)", "", null]) assert.equal(safeReturn(bad as any), undefined, String(bad));
});

// ── Wix Stores products ─────────────────────────────────────────────────────────────────────
const FORM = { name: "Edition 02", description: "First paragraph.\n\nSecond.", images: ["https://static.wixstatic.com/media/a.jpg"], price: "25", salePrice: "19.90", sku: "ED02", stockMode: "quantity", quantity: 40, ribbon: "New", visible: false };

test("product form validation", () => {
  assert.throws(() => cleanProduct({ price: "10" }), /name is required/);
  assert.throws(() => cleanProduct({ name: "X", price: "ten" }), /price/);
  assert.throws(() => cleanProduct({ name: "X", price: "10", salePrice: "12" }), /lower than the regular/);
  assert.throws(() => cleanProduct({ name: "X", price: "10", stockMode: "quantity", quantity: -1 }), /in stock/);
  const f = cleanProduct({ ...FORM, images: ["javascript:alert(1)", "https://static.wixstatic.com/media/a.jpg"] });
  assert.equal(f.images.length, 1);
  assert.equal(cleanProduct({ name: "X", price: "10,5" }).price, "10.5");
});

test("create payload: physical product, one variant, sale price as compare-at, inventory", () => {
  const p = createPayload(cleanProduct(FORM));
  assert.equal(p.productType, "PHYSICAL");
  assert.equal(p.visible, false, "Save draft creates a hidden product");
  assert.deepEqual(p.variantsInfo.variants[0].price, { actualPrice: { amount: "19.90" }, compareAtPrice: { amount: "25" } });
  assert.deepEqual(p.variantsInfo.variants[0].inventoryItem, { quantity: 40 });
  assert.equal(p.variantsInfo.variants[0].sku, "ED02");
  assert.deepEqual(p.media, { itemsInfo: { items: [{ url: "https://static.wixstatic.com/media/a.jpg" }] } });
  assert.deepEqual(p.ribbon, { name: "New" });
  assert.equal(descriptionText(p.description), "First paragraph.\n\nSecond.");
});

test("update payload: only changes, current revision, stock untouched unless edited, variants left alone", () => {
  const current = {
    _id: "p1", revision: "7", name: "Edition 02", visible: true,
    description: descriptionNodes("Same text."),
    media: { itemsInfo: { items: [{ _id: "m1", url: "https://static.wixstatic.com/media/a.jpg" }] } },
    variantsInfo: { variants: [{ _id: "v1", visible: true, price: { actualPrice: { amount: "25" } }, inventoryStatus: { inStock: true } }] },
  };
  const form = cleanProduct({ ...toForm(current), price: "30", stockChanged: false });
  const out = updatePayload(form, current);
  assert.equal(out.revision, "7");
  assert.equal(out.name, undefined, "unchanged name not sent");
  assert.equal(out.description, undefined, "unchanged description not sent (keeps its rich formatting)");
  assert.equal(out.media, undefined, "unchanged images not sent");
  assert.deepEqual(out.variantsInfo.variants[0], { _id: "v1", choices: [], visible: true, price: { actualPrice: { amount: "30" } } });
  const withStock = updatePayload(cleanProduct({ ...toForm(current), stockMode: "status", inStock: false, stockChanged: true }), current);
  assert.deepEqual(withStock.variantsInfo.variants[0].inventoryItem, { inStock: false });

  const multi = { ...current, options: [{ name: "Size" }], variantsInfo: { variants: [{ _id: "v1" }, { _id: "v2" }] } };
  assert.equal(editability(multi).simple, false);
  assert.equal(updatePayload(cleanProduct({ ...toForm(multi), name: "Renamed", price: "1" }), multi).variantsInfo, undefined, "variant prices/stock stay with the Wix dashboard");
});

test("shop order: featured first, then display order, then the store's order", () => {
  const list = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  assert.deepEqual(arrangeProducts(list, { featured: ["d"], order: { c: 1, b: 2 } }).map((p) => p.id), ["d", "c", "b", "a"]);
  assert.deepEqual(arrangeProducts(list, { featured: [], order: {} }).map((p) => p.id), ["a", "b", "c", "d"]);
});
