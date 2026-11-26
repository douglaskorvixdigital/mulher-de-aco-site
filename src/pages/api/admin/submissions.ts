// Editorial review of form submissions (stories, nominations, partnership inquiries, contact).
// The submissions themselves stay in Wix Forms, untouched; the review status, notes and the
// reviewer are kept alongside in SubmissionReviews (ADMIN-only).
// Workflow: new → in review → contacted → approved → converted to draft  (or declined).
import type { APIRoute } from "astro";
import { handle, audit } from "../../../lib/server/admin";
import { first, insert, update, HttpError } from "../../../lib/server/cms";
import { REVIEW_STATES } from "../../../lib/forms";

const REVIEW = REVIEW_STATES.map((r) => r.value) as string[];

export const POST: APIRoute = async ({ request, url }) =>
  handle(request, url, "edit", async (staff) => {
    const b = await request.json().catch(() => ({}));
    const submissionId = String(b.submissionId ?? "");
    const formId = String(b.formId ?? "");
    const status = String(b.status ?? "");
    if (!submissionId || !formId) throw new HttpError(400, "Missing submission.");
    if (!REVIEW.includes(status)) throw new HttpError(422, "Unknown review status.");
    const notes = String(b.notes ?? "").slice(0, 4000);
    const rec = await first("SubmissionReviews", { submissionId });
    if (rec) await update("SubmissionReviews", rec._id, { status, notes, reviewer: staff.name });
    else await insert("SubmissionReviews", { submissionId, formId, status, notes, reviewer: staff.name });
    await audit(staff, `review:${status}`, "submission", submissionId, formId);
    return { ok: true };
  });
