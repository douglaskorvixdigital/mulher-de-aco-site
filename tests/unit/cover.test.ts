// Article covers: the whole photograph is requested (no centre crop) and the page crops around the focal point.
import { test } from "node:test";
import assert from "node:assert/strict";
import { coverImage } from "../../src/lib/cover";
import { COVER_FOCUS, MODULES } from "../../src/lib/modules";
import { clean } from "../../src/lib/validate";

const ID = "wix:image://v1/abc_def~mv2.jpg/x.jpg#originWidth=1066&originHeight=1333";
const BOX = { width: 800, height: 1000 };

test("a cover with a known size is never pre-cropped or upscaled, and keeps its focal point", () => {
  for (const v of [ID, "https://static.wixstatic.com/media/abc_def~mv2.jpg#originWidth=1066&originHeight=1333"]) {
    const c = coverImage({ cover: v, coverFocus: "top" }, BOX)!;
    assert.equal(c.position, "50% 10%");
    assert.deepEqual([c.width, c.height], [1066, 1333]);
    const sizes = [...c.srcset!.matchAll(/w_(\d+),h_(\d+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    assert.deepEqual(sizes.map((s) => s[0]), [480, 800, 1066]);
    for (const [w, h] of sizes) assert.ok(Math.abs(h / w - 1333 / 1066) < 0.01, w + "x" + h);
    assert.ok(!c.src.includes("#"));
  }
});

test("without a size it falls back to the box; no cover gives null; unknown focus is centred", () => {
  const c = coverImage({ cover: "https://static.wixstatic.com/media/abc_def~mv2.jpg" }, BOX)!;
  assert.match(c.src, /w_800,h_1000/);
  assert.equal(c.srcset, undefined);
  assert.equal(coverImage({ cover: ID, coverFocus: "x" }, BOX)!.position, "50% 50%");
  assert.equal(coverImage({}, BOX), null);
});

test("the admin only accepts the listed crops", () => {
  for (const o of COVER_FOCUS) assert.equal(clean(MODULES.stories, { coverFocus: o.value }, { partial: true }).coverFocus, o.value);
  assert.throws(() => clean(MODULES.stories, { coverFocus: "50% 10%;x" }, { partial: true }), /choose one/);
});
