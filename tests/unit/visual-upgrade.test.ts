// Social links and Maria's photographs: exact URLs, files present, accessible text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import { SOCIAL } from "../../src/lib/site";
import { MARIA_PHOTOS, photoSrc } from "../../src/lib/maria-photos";

test("social profiles are exactly the addresses the client supplied", () => {
  assert.deepEqual(SOCIAL.map((s) => [s.id, s.url]), [
    ["facebook", "https://www.facebook.com/share/1fLnsvXbNf/?mibextid=wwXIfr"],
    ["instagram", "https://www.instagram.com/marrym88production?knvt=MWY5ZXpyZ3dsMWxwbw=="],
    ["youtube", "https://youtube.com/@mariaalves-m5u?si=LejaZradm2fxkwDU"],
  ]);
});

test("every photo size exists on disk and every photo has English alt text and a caption", () => {
  for (const p of Object.values(MARIA_PHOTOS)) {
    for (const w of p.widths) assert.ok(existsSync("public" + photoSrc(p, w)), photoSrc(p, w));
    assert.ok(p.alt.length > 20 && p.caption.length > 5, p.id);
    assert.ok(p.width > 0 && p.height > 0, p.id);
  }
});

test("public pages carry no admin paths or item ids (only the existing sign-in link and previews' back links)", () => {
  const files = [...globSync("src/pages/**/*.astro"), ...globSync("src/components/*.astro")].map((f) => f.replace(/\\/g, "/")).filter((f) => !f.startsWith("src/pages/admin/"));
  assert.ok(files.length > 20);
  for (const f of files) {
    const bad = readFileSync(f, "utf8").split("\n").filter((l) => /data-edit|data-actions/.test(l) || (/["`]\/admin\//.test(l) && !/admin\/login|Back to the editor/.test(l)));
    assert.deepEqual(bad.filter((l) => !l.trim().startsWith("//")), [], f);
  }
});
