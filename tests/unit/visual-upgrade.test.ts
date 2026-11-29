// Social links and Maria's photographs: exact URLs, files present, accessible text.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
