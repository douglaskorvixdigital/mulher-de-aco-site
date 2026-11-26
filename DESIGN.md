# A Mulher de Aço — Design & platform notes

## Identity
- **Colour**: the living sky of the cover — royal `#1748C9`, celestial `#7CC1FF` — with solar gold (`#FFC94D`, text gold `#8A5A00`) as an accent only, and a lot of white paper. Deep blue is a *moment* (footer, one chapter per page), never the page. Tokens live in `src/styles/global.css` (`@theme`).
- **Type** (all OFL, self-hosted via Fontsource):
  - **Fraunces** (display, optical sizes + soft axis) — a warm, sturdy editorial serif; magazine presence without hairlines that disappear at medium sizes. Headlines, titles, numerals.
  - **Newsreader** (long-form text, optical sizes) — drawn for sustained on-screen reading; wide Latin coverage (Portuguese, Spanish…). Article bodies, deks, statements.
  - **DM Sans** (text and interface) — clean and very legible on phones. Navigation, metadata, buttons, forms, the admin.
  - The approved **cinematic intro** keeps its own Cinzel + Epilogue, scoped inside `Intro.astro`, so the portal's type system never alters it.
- **Roles** (CSS classes): `.display` / `.headline` (Fraunces), `.dek` / `.prose` / `.serif` (Newsreader), `.kicker` / `.meta` / `.label` (DM Sans). Buttons: `.btn-gold` (primary), `.btn-royal`, `.btn-line`, `.btn-quiet`.
- **Images without a photograph** get a typographic plate in the brand blue (`.plate-type`) — never a stock photo or an AI image of a real person.

## Motion
- Purposeful and quiet: native cross-page view transitions (fade + rise, no curtain), headlines that rise line by line, images revealed by a mask as they enter, section reveals once (`[data-reveal]`, content visible without JS), hover lifts, the Home opening after the intro.
- No cursor followers, no mouse parallax, no scroll-jacking. `prefers-reduced-motion` collapses everything (and skips the intro).

## Content model (Wix CMS)
| Collection | Read | What |
|---|---|---|
| `Stories` | admin (server only) | Articles, reportages, interviews, essays. Body is `{ blocks: [...] }` (paragraph, heading, quote, image + caption + credit, divider). Optional original-language title/body. |
| `EditorialCategories` | admin | Categories shown as filters. |
| `SiteContent` | admin | `home`, `settings`, `about`, `mission`, `founder`, `privacy`, `terms`, `cookies` — each with `draft` and `published`. |
| `PortalStaff` | admin | Who can use `/admin/*` and with which role. |
| `AuditLog`, `NewsletterSignups`, `SubmissionReviews` | admin | Change history, sign-ups with consent, review status of form submissions. |
| `Editions`, `Events`, `WomenOfSteel`, `Partners` | anyone (pre-existing) | Gained `status`, `featured`, SEO and module fields. |

**Workflow statuses**: draft → pending (submitted) → scheduled / published → unpublished / archived. Public pages show only `published`, or `scheduled` once its date has passed (no background job needed). Items created before the workflow have no status and count as published, except seed placeholders.

**Before launch**: switch `Editions`, `Events`, `WomenOfSteel`, `Partners` read permission to *Admin* (all public pages now read them on the server), so drafts in those collections can't be read through the public API either.

## Admin (`/admin/*`)
- Sign in: footer **Admin login** → `/admin/login` → Wix's own member login. No passwords in this code.
- `/admin` itself is reserved by the `@wix/astro` integration (it redirects to the Wix dashboard); the portal's dashboard is `/admin/dashboard`.
- Roles are checked **on the server** for every page and every `/api/admin` call; admin API calls also require a same-origin request header (CSRF guard).
  - **Administrator**: everything — publish, schedule, unpublish, archive, delete, Home and pages, settings, staff, newsletter export.
  - **Editor**: drafts, media, submissions review, submit for approval. Cannot publish, change live content, manage people or settings.
- Granting access: an administrator adds the person's email in *Staff & roles*; the person signs up on the site with that email.
- Products, orders and payments stay in Wix Stores (dashboard); the admin shows them read-only and links there.

## Languages
English is the original. Story originals (e.g. Portuguese) are native and switchable on the story page. Other languages open Google Translate's public page translation in a new tab — Google retired the embeddable Website Translator widget on 1 October 2026, so it isn't used. Machine translations are not indexed as separate pages.
