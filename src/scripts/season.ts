// Life of the seasonal card: when it opens, what the star does, sharing, and the end of the campaign.
// Time is the server's: the page carries the moment it was rendered, and it is checked again whenever
// that moment and the device's clock disagree or the page comes back from the background.
import { readSeasonHash, seasonLink } from "../lib/season";
import { greetingText, type ChristmasCopy } from "../lib/season-christmas";

const card = document.getElementById("season-card") as HTMLDialogElement | null;
if (card && typeof card.showModal === "function") {
  const { id, hash } = card.dataset as { id: string; hash: string };
  const endsAt = Number(card.dataset.ends);
  const SITE = "https://www.amulherdeaco.com";
  const KEY = `mda-season:${id}`;
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = <T extends HTMLElement>(s: string) => card.querySelector<T>(s)!;
  const call = document.querySelector<HTMLElement>("[data-season-call]");
  const copy = JSON.parse(document.getElementById("season-copy")!.textContent!) as Record<string, ChristmasCopy>;

  // ── language: the one the visitor chose in the site's menu (Google's translated page carries it in
  // the address) or the one in a shared link. Languages without our own translation are left to Google.
  const got = readSeasonHash(location.hash, hash);
  const chosen = (new URLSearchParams(location.search).get("_x_tr_tl") || got?.lang || "en").slice(0, 2);
  const lang = copy[chosen] ? chosen : "en";
  const c = copy[lang];
  if (!copy[chosen]) { card.classList.remove("notranslate"); card.removeAttribute("translate"); }
  if (lang !== "en") {
    card.lang = lang;
    document.querySelectorAll<HTMLElement>("#season-card [data-t], [data-season-call] [data-t]").forEach((el) => { el.textContent = c[el.dataset.t as keyof ChristmasCopy] as string; });
    q("[data-star]").setAttribute("aria-label", c.star);
    q("[data-letter]").replaceChildren(...c.paragraphs.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
  }
  if (got && (got.to || got.from)) {
    q("[data-got]").hidden = false;
    q("[data-got-title]").textContent = got.from ? c.gotFrom.replace("{from}", () => got.from) : c.gotPlain;
    q("[data-got-text]").textContent = greetingText(c, got.to, got.from);
  }

  // ── clock
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  let base = Number(card.dataset.now);
  let p0 = nav?.responseStart ?? 0;
  let d0 = Date.now() - (performance.now() - p0);
  let synced = Date.now();
  const now = () => base + Math.max(performance.now() - p0, Date.now() - d0);
  const sync = async () => {
    try {
      const r = await fetch("/api/season", { cache: "no-store" });
      const t = Number((await r.json()).now);
      if (!t) throw new Error("no time");
      base = t; p0 = performance.now(); d0 = Date.now();
    } catch {
      // offline or proxied: trust whichever clock is further on, so an old page never outlives the campaign
      base = Math.max(now(), Date.now()); p0 = performance.now(); d0 = Date.now();
    }
    synced = Date.now();
  };

  // ── end of the campaign
  let over = false;
  let timer = 0;
  const finish = () => {
    if (over) return;
    over = true;
    clearTimeout(timer);
    if (card.open) card.close();
    card.remove();
    call?.remove();
    document.getElementById("season-copy")?.remove();
    if (location.hash.slice(1).split("?")[0] === hash) history.replaceState(null, "", location.pathname + location.search);
  };
  const watch = () => {
    clearTimeout(timer);
    if (over) return;
    const left = endsAt - now();
    if (left <= 0) finish();
    else timer = window.setTimeout(watch, Math.min(left, 30_000));
  };
  const recheck = async () => { if (over) return; if (Date.now() - synced > 60_000) await sync(); watch(); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) recheck(); });
  addEventListener("pageshow", (e) => { if (e.persisted) { synced = 0; recheck(); } });

  // ── opening and closing
  const cover = q("[data-cover]");
  const inside = q("[data-inside]");
  const show = () => {
    if (over || card.open) return;
    card.classList.remove("leaving");
    card.showModal();
  };
  const dismiss = () => {
    // seen for this session; the entrance does not follow it on the next visit to the Home either
    try { sessionStorage.setItem(KEY, "1"); sessionStorage.setItem("mda-intro-done", "1"); } catch { /* still closes */ }
    if (location.hash.slice(1).split("?")[0] === hash) history.replaceState(null, "", location.pathname + location.search);
    card.classList.add("leaving");
    setTimeout(() => { card.close(); card.classList.remove("leaving"); call?.focus({ preventScroll: true }); }, reduce ? 0 : 420);
  };
  card.addEventListener("cancel", (e) => { e.preventDefault(); dismiss(); });
  card.querySelectorAll("[data-dismiss]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); dismiss(); }));

  const reveal = () => {
    cover.hidden = true;
    card.classList.add("reading");
    q(".xm-letter-title").focus({ preventScroll: true });
  };
  const sparks = () => {
    const star = q("[data-star] svg").getBoundingClientRect();
    for (let i = 0; i < 22; i++) {
      const s = document.createElement("i");
      s.className = "xm-spark";
      s.style.left = `${star.left + star.width / 2}px`;
      s.style.top = `${star.top + star.height * 0.33}px`;
      cover.append(s);
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.3;
      const r = 90 + Math.random() * 190;
      s.animate(
        [{ transform: "translate(0,0) scale(.4)", opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r + 40}px) scale(1)`, opacity: 0 }],
        { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.16,1,.3,1)", fill: "both" },
      );
    }
  };
  let opened = false;
  q("[data-star]").addEventListener("click", () => {
    if (opened) return;
    opened = true;
    inside.hidden = false;
    if (reduce) { reveal(); return; }
    card.classList.add("opening");
    sparks();
    setTimeout(() => card.classList.add("parting"), 560);
    setTimeout(reveal, 1850);
  });
  // reopened from the Home, the card shows the letter if it was already opened, the cover if not
  call?.addEventListener("click", show);
  addEventListener("hashchange", () => { if (readSeasonHash(location.hash, hash)) show(); });

  // ── sharing
  const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
  const say = (el: HTMLElement, text: string) => { el.textContent = ""; requestAnimationFrame(() => { el.textContent = text; }); };
  const put = async (text: string, el: HTMLElement, done: string) => {
    try { await navigator.clipboard.writeText(text); say(el, done); } catch { say(el, c.copyFailed); }
  };
  const status = q("[data-status]");
  const link = seasonLink(SITE, hash, { lang });
  q<HTMLAnchorElement>("[data-wa]").href = wa(`${c.shareLine} ${link}`);
  q("[data-copy]").addEventListener("click", () =>
    put([c.letterTitle, ...c.paragraphs, c.wish, `${c.closing}\nMaria Barile\n${c.role}`, c.motto, link].join("\n\n"), status, c.copied));
  q("[data-link]").addEventListener("click", async () => {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ title: c.title, text: c.shareLine, url: link }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    put(link, status, c.linkCopied);
  });

  const form = q<HTMLFormElement>("[data-own]");
  const field = (n: string) => (form.elements.namedItem(n) as HTMLInputElement).value.trim();
  const ownText = () => greetingText(c, field("to"), field("from"));
  const ownShare = () => `${ownText()}\n\n${c.greetShare} ${seasonLink(SITE, hash, { lang, to: field("to"), from: field("from") })}`;
  const draw = () => { q("[data-own-text]").textContent = ownText(); q<HTMLAnchorElement>("[data-own-wa]").href = wa(ownShare()); };
  form.addEventListener("input", draw);
  form.addEventListener("submit", (e) => e.preventDefault());
  draw();
  q("[data-own-copy]").addEventListener("click", () => put(ownShare(), q("[data-own-status]"), c.copied));

  // ── start
  (async () => {
    if (Math.abs(Date.now() - now()) > 60_000) await sync();
    watch();
    if (root.dataset.seasonOpen === "1") show();
  })();
}
