// Newsletter sign-up endpoint. Validates, filters obvious bots (honeypot + minimum fill time), and
// stores the sign-up with its consent in the admin-only NewsletterSignups collection. Nothing is
// sent anywhere else; campaigns are a separate, later integration (see DESIGN.md / report).
import type { APIRoute } from "astro";
import { first, insert } from "../../lib/server/cms";

const CONSENT_TEXT = "I agree to receive emails from A Mulher de Aço. I can unsubscribe at any time.";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

export const POST: APIRoute = async ({ request }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const consent = form.get("consent") === "yes";
  const source = String(form.get("source") ?? "site").slice(0, 40);
  const startedAt = Number(form.get("t") ?? 0);

  // bots: a filled honeypot or an instant submission gets a neutral answer and is not stored
  if (String(form.get("company_website") ?? "") !== "" || (startedAt && Date.now() - startedAt < 1500)) {
    return json({ message: "Thank you." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) return json({ error: "Please enter a valid email address." }, 422);
  if (!consent) return json({ error: "Please confirm you want to receive our emails." }, 422);

  try {
    const existing = await first("NewsletterSignups", { email });
    if (existing) return json({ message: "You're already on the list — thank you." });
    await insert("NewsletterSignups", {
      email,
      name,
      consent: true,
      consentText: CONSENT_TEXT,
      language: (request.headers.get("accept-language") ?? "").split(",")[0].slice(0, 20),
      source,
      status: "subscribed",
    });
    return json({ message: "Thank you — you're on the list." });
  } catch (err) {
    console.error("newsletter sign-up failed", err);
    return json({ error: "We couldn't save your sign-up right now. Please try again later." }, 503);
  }
};
