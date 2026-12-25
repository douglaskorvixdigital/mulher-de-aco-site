// Seasonal campaign: the period in São Paulo time and the greeting link.
import { test } from "node:test";
import assert from "node:assert/strict";
import { activeSeason, readSeasonHash, seasonLink, zonedTime } from "../../src/lib/season";
import { CHRISTMAS, greetingText } from "../../src/lib/season-christmas";

const at = (sp: string) => activeSeason(Date.parse(sp + "-03:00"))?.id ?? null;

test("Christmas 2026 runs to the last second of 25 December in São Paulo", () => {
  assert.equal(at("2026-12-25T12:00:00"), "christmas-2026");
  assert.equal(at("2026-12-25T23:59:00"), "christmas-2026");
  assert.equal(at("2026-12-25T23:59:59"), "christmas-2026");
  assert.equal(at("2026-12-26T00:00:00"), null);
  assert.equal(at("2026-12-26T10:00:00"), null);
  assert.equal(at("2027-12-25T12:00:00"), null);
});

test("wall-clock times are read in their own time zone, clock changes included", () => {
  assert.equal(new Date(zonedTime("2026-12-26T00:00:00", "America/Sao_Paulo")).toISOString(), "2026-12-26T03:00:00.000Z");
  assert.equal(new Date(zonedTime("2026-07-01T00:00:00", "America/New_York")).toISOString(), "2026-07-01T04:00:00.000Z");
  assert.equal(new Date(zonedTime("2026-03-08T03:00:00", "America/New_York")).toISOString(), "2026-03-08T07:00:00.000Z");
});

test("greeting names travel in the hash only, trimmed and limited", () => {
  const link = seasonLink("https://x.test", "christmas", { lang: "pt", to: " João & Ana ", from: "Zé" });
  const u = new URL(link);
  assert.equal(u.search, "");
  assert.deepEqual(readSeasonHash(u.hash, "christmas"), { to: "João & Ana", from: "Zé", lang: "pt" });
  assert.equal(seasonLink("https://x.test", "christmas", { lang: "en" }), "https://x.test/#christmas");
  assert.equal(readSeasonHash("#christmas?to=" + "a".repeat(90), "christmas")!.to.length, 40);
  assert.equal(readSeasonHash("#jornada", "christmas"), null);
});

test("every language has the full letter, and a greeting is never signed by Maria", () => {
  for (const c of Object.values(CHRISTMAS)) {
    assert.equal(c.paragraphs.length, 6);
    assert.deepEqual(Object.keys(c).sort(), Object.keys(CHRISTMAS.en).sort());
    assert.ok(!greetingText(c, "Ana", "Zé").includes("Maria"));
    assert.ok(greetingText(c, "$&", "").includes("$&"));
  }
});
