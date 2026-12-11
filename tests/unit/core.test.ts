// Unit tests for the portal's pure rules. Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderBlocks, inline, paragraphs, readingMinutes, textToHtml, lines } from "../../src/lib/blocks";
import { CAN, can } from "../../src/lib/permissions";
import { clean } from "../../src/lib/validate";
import { isLive, publicView } from "../../src/lib/live";
import { MODULES, TRANSITIONS, slugify } from "../../src/lib/modules";

// ── sanitisation (XSS) ──────────────────────────────────────────────────────────────────────
test("block text is escaped: HTML in a paragraph is shown, never executed", () => {
  const html = renderBlocks({ blocks: [{ t: "p", text: '<img src=x onerror="alert(1)"><script>alert(2)</script>' }] });
  assert.ok(!html.includes("<script>") && !html.includes("<img"), html);
  assert.ok(html.includes("&lt;script&gt;"));
});
test("links only allow http(s), mailto and site paths — javascript: is neutralised", () => {
  assert.match(inline("[x](javascript:alert(1))"), /href="#"/);
  assert.match(inline("[x](//evil.example)"), /href="#"/);
  assert.match(inline("[site](/stories)"), /href="\/stories"/);
  assert.match(inline("[web](https://example.com)"), /href="https:\/\/example\.com" target="_blank" rel="noopener"/);
});
test("image attributes are escaped and quotes cannot break out", () => {
  const html = renderBlocks({ blocks: [{ t: "image", src: 'a.jpg" onload="x', alt: '"><b>', caption: "c", credit: "<i>" }] });
  assert.ok(!html.includes('onload="x'), html);
  assert.ok(html.includes("&quot;&gt;&lt;b&gt;"));
  assert.ok(html.includes("&lt;i&gt;"));
});
test("inline emphasis renders, unknown block types are dropped", () => {
  assert.equal(inline("**a** and *b*"), "<strong>a</strong> and <em>b</em>");
  assert.equal(renderBlocks({ blocks: [{ t: "evil", text: "x" }, { t: "hr" }] }), "<hr />");
});
test("legacy rich text is reduced to safe paragraphs", () => {
  assert.equal(paragraphs("<p>One</p><script>steal()</script><p>Two</p>"), "<p>One</p>\n<p>Two</p>");
  assert.equal(textToHtml("## Title\nText"), "<h2>Title</h2>\n<p>Text</p>");
  assert.deepEqual(lines(" a \n\n b "), ["a", "b"]);
});
test("reading time is at least one minute and grows with length", () => {
  assert.equal(readingMinutes({ blocks: [{ t: "p", text: "short" }] }), 1);
  assert.equal(readingMinutes({ blocks: [{ t: "p", text: "word ".repeat(660) }] }), 3);
});

// ── permissions ─────────────────────────────────────────────────────────────────────────────
test("administrators can do everything", () => {
  for (const a of Object.keys(CAN) as (keyof typeof CAN)[]) assert.ok(can({ role: "admin" }, a), a);
});
test("editors prepare work but cannot publish, delete or govern", () => {
  const ed = { role: "editor" as const };
  for (const a of ["view", "edit", "submit"] as const) assert.ok(can(ed, a), a);
  for (const a of ["approve", "publish", "schedule", "unpublish", "archive", "delete", "settings", "staff"] as const) assert.equal(can(ed, a), false, a);
});
test("no staff record means no access", () => {
  for (const a of Object.keys(CAN) as (keyof typeof CAN)[]) assert.equal(can(null, a), false);
});

// ── validation ──────────────────────────────────────────────────────────────────────────────
const stories = MODULES.stories;
test("required fields are enforced", () => {
  assert.throws(() => clean(stories, { title: "" }), /required/i);
});
test("unknown fields are dropped and types coerced", () => {
  const out = clean(stories, { title: "T", slug: "Ação Ç!", byline: "M", body: { blocks: [{ t: "p", text: "x" }, { nope: 1 }] }, featured: "yes", seriesPart: "2", status: "published", _owner: "x", isAdmin: true }, { partial: true });
  assert.equal(out.slug, "acao-c");
  assert.equal(out.featured, true);
  assert.equal(out.seriesPart, 2);
  assert.deepEqual(out.body, { blocks: [{ t: "p", text: "x" }] });
  assert.ok(!("status" in out) && !("_owner" in out) && !("isAdmin" in out), "workflow/system fields can't be set through save");
});
test("links must be https and times must look like HH:MM", () => {
  assert.throws(() => clean(MODULES.editions, { flipbookUrl: "javascript:alert(1)" }, { partial: true }), /https/);
  assert.throws(() => clean(MODULES.events, { startTime: "7pm" }, { partial: true }), /19:30/);
  assert.equal(clean(MODULES.events, { startTime: "19:30" }, { partial: true }).startTime, "19:30");
});
test("over-long text is refused", () => {
  assert.throws(() => clean(stories, { seoDescription: "x".repeat(1000) }, { partial: true }), /too long/);
});
test("slugify is URL-safe", () => {
  assert.equal(slugify("  The Letters, the Radio & Track!  "), "the-letters-the-radio-track");
});

// ── publication rules ───────────────────────────────────────────────────────────────────────
test("only published or due scheduled items are live", () => {
  const past = new Date(Date.now() - 60_000).toISOString();
  const future = new Date(Date.now() + 86_400_000).toISOString();
  assert.equal(isLive({ status: "published", title: "a" }), true);
  assert.equal(isLive({ status: "draft", title: "a" }), false);
  assert.equal(isLive({ status: "pending", title: "a" }), false);
  assert.equal(isLive({ status: "unpublished", title: "a" }), false);
  assert.equal(isLive({ status: "archived", title: "a" }), false);
  assert.equal(isLive({ status: "scheduled", publishAt: past, title: "a" }), true);
  assert.equal(isLive({ status: "scheduled", publishAt: future, title: "a" }), false);
  assert.equal(isLive({ status: "scheduled", title: "a" }), false, "scheduled without a date never goes live");
  assert.equal(isLive({ title: "Legacy item" }), true, "items from before the workflow stay visible");
  assert.equal(isLive({ title: "[Placeholder] x" }), false, "seed placeholders never show");
  assert.equal(isLive({ status: "scheduled", publishDate: { $date: past }, title: "a" }, "publishDate"), true);
});
test("workflow transitions are coherent", () => {
  assert.equal(TRANSITIONS.submit.to, "pending");
  assert.ok((TRANSITIONS.submit.from as readonly string[]).includes("draft"));
  assert.ok(!(TRANSITIONS.unpublish.from as readonly string[]).includes("draft"));
  assert.deepEqual(TRANSITIONS.restore.from, ["archived"]);
  assert.ok((TRANSITIONS.publish.from as readonly string[]).includes("pending"));
});
test("every module declares its title field and a slug", () => {
  for (const m of Object.values(MODULES)) {
    assert.ok(m.fields.some((f) => f.key === m.titleField), m.id);
    if (m.id !== "partners") assert.ok(m.fields.some((f) => f.key === "slug" && f.required), m.id);
  }
});
test("the full-edition links are marked internal in the editor", () => {
  for (const k of ["flipbookUrl", "pdfUrl", "externalUrl"]) assert.match(MODULES.editions.fields.find((f) => f.key === k)!.label, /internal/i);
});
test("public pages never receive the full-edition links", () => {
  const ed = { _id: "1", title: "Edition 01", flipbookUrl: "https://example.com/book", pdfUrl: "https://example.com/a.pdf", externalUrl: "https://example.com/x", productSlug: "p" };
  const pub = publicView("Editions", ed);
  assert.ok(!("flipbookUrl" in pub) && !("pdfUrl" in pub) && !("externalUrl" in pub));
  assert.equal(pub.productSlug, "p");
  assert.equal(ed.flipbookUrl, "https://example.com/book", "the stored item is not mutated");
  assert.equal(publicView("Events", { _id: "e", externalUrl: "https://example.com/e" }).externalUrl, "https://example.com/e", "events keep their public info link");
});

test("body image beside the text: left/right become a class, anything else stays full width", async () => {
  const { renderBlocks } = await import("../../src/lib/blocks");
  const html = (align: any) => renderBlocks([{ t: "image", src: "/a.jpg", align }], (s, w, beside) => `${s}?w=${w}&b=${beside ? 1 : 0}`);
  assert.match(html("left"), /class="inline-figure fig-left".*b=1/);
  assert.match(html("right"), /class="inline-figure fig-right"/);
  for (const a of [undefined, "full", "x\" onload=\"y"]) assert.match(html(a), /class="inline-figure"><img src="\/a\.jpg\?w=1400&amp;b=0"/);
});

// ── gallery block ───────────────────────────────────────────────────────────────────────────
test("gallery block: every photo keeps its own alt, caption and credit, escaped", () => {
  const html = renderBlocks({ blocks: [{ t: "gallery", title: "Gallery", photos: [
    { src: "https://static.wixstatic.com/media/a~mv2.jpg", alt: 'Runners "at" dawn', caption: "The start", credit: "Foto: X" },
    { src: "", alt: "dropped" },
  ] }] });
  assert.match(html, /<section class="gallery-block" aria-label="Gallery"><h2>Gallery<\/h2>/);
  assert.equal((html.match(/<figure>/g) || []).length, 1);
  assert.match(html, /alt="Runners &quot;at&quot; dawn"/);
  assert.match(html, /<span class="cap">The start<\/span> <span class="credit">Foto: X<\/span>/);
});

test("gallery block survives validation; unsafe photo sources are dropped", () => {
  const out = clean(MODULES.stories, { body: { blocks: [{ t: "gallery", title: "G", photos: [
    { src: "javascript:alert(1)", alt: "x" }, { src: "wix:image://v1/a~mv2.jpg/a.jpg", alt: "ok", caption: "c", credit: "cr", extra: 1 },
  ] }] } }, { partial: true });
  assert.deepEqual(out.body.blocks, [{ t: "gallery", title: "G", photos: [{ src: "wix:image://v1/a~mv2.jpg/a.jpg", alt: "ok", caption: "c", credit: "cr" }] }]);
});

// ── moved pages ─────────────────────────────────────────────────────────────────────────────
import { movedStory } from "../../src/lib/moved";
test("an article moved to Events points at its event page; others stay put", () => {
  assert.equal(movedStory("centro-civico-ecuatoriano-danbury-navidad-2026"), "/events/christmas-celebration-ecuadorian-civic-center-danbury-2026");
  assert.equal(movedStory("norte-run-2026-mata-do-milho-joao-dourado"), null);
});
