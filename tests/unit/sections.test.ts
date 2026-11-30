// Every article belongs to exactly one page: Stories or Subjects.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isPersonal, isPersonalSubject, subjectHref } from "../../src/lib/sections";

test("the subject decides the page", () => {
  for (const c of ["founders-journey", "life-stories"]) { assert.equal(isPersonal({ category: c, kind: "reportage" }), true); assert.equal(subjectHref(c), "/stories?category=" + c); }
  for (const c of ["reportage", "interviews", "leadership-enterprise", "culture-identity", "new-one"]) { assert.equal(isPersonal({ category: c, kind: "personal-essay" }), false); assert.equal(subjectHref(c), "/subjects/" + c); }
});
test("without a subject, the format decides", () => {
  assert.equal(isPersonal({ kind: "personal-essay" }), true);
  assert.equal(isPersonal({ kind: "interview" }), false);
  assert.equal(isPersonal({}), false);
  assert.equal(isPersonalSubject(undefined), false);
});
