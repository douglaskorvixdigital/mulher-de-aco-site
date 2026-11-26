// Camera and choreography for the cinematic entrance (src/components/intro/Intro.astro).
//
// Every scene is a target state. A click builds one timeline from wherever things are to the
// target, so Next, Back and jumps stay continuous; a click during a move interrupts it and heads
// for the new target (nothing queues). Per transition (choreograph): the camera is the lead and
// starts on the click; the old text leaves all at once and fast; scenery rides on the camera move;
// the new title lands as the camera settles; the progress answers at the click.
// Only transform, opacity, clip-path, filter and colour animate.
import { gsap } from "gsap";

const KEY = "mda-intro-done";
const root = document.getElementById("intro");

type Cam = { x: number; y: number; z: number };
interface State {
  cam: Cam;
  sky: [string, string, string, string, string];
  sun: { y: number; s: number; o: number };
  mid: number;                                   // monuments out of the haze, 0..1
  path: number;                                  // the road of light, 0..1
  plate: { x: number; s: number; o: number; b: number };
  globe: { y: number; s: number; o: number };
  arc: number;                                   // ribbon of flags, 0..1
  routes: number;
  dest: number;                                  // the passage open, 0..1
}

const S: Record<number, State> = {
  1: { cam: { x: 0, y: 0, z: 1 }, sky: ["#0A2A86", "#1B57D2", "#5A9EEA", "#FFD58A", "#FFF1C4"], sun: { y: 0, s: 1, o: 1 },
       mid: 0, path: 0.35, plate: { x: 0, s: 1, o: 1, b: 0 }, globe: { y: 75, s: 0.85, o: 0 }, arc: 0, routes: 0, dest: 0 },
  2: { cam: { x: 0, y: 0, z: 1.32 }, sky: ["#123FB0", "#2F76E6", "#86C1F7", "#FFCB73", "#FFE9B0"], sun: { y: 4, s: 1.25, o: 1 },
       mid: 1, path: 1, plate: { x: -34, s: 1.32, o: 0, b: 8 }, globe: { y: 75, s: 0.85, o: 0 }, arc: 0, routes: 0, dest: 0 },
  3: { cam: { x: 0, y: 78, z: 1.1 }, sky: ["#082678", "#1748C9", "#3C86EE", "#8FCBFF", "#CFE8FF"], sun: { y: 55, s: 0.9, o: 0.4 },
       mid: 0.18, path: 0, plate: { x: -34, s: 1.32, o: 0, b: 8 }, globe: { y: 0, s: 1, o: 1 }, arc: 1, routes: 1, dest: 0 },
  4: { cam: { x: 0, y: 78, z: 1.1 }, sky: ["#1C5FDB", "#5FA8F5", "#BFE0FF", "#FFE3A0", "#FFF8E6"], sun: { y: 20, s: 1.6, o: 1 },
       mid: 0, path: 0, plate: { x: -34, s: 1.32, o: 0, b: 8 }, globe: { y: 0, s: 7, o: 0 }, arc: 0, routes: 1, dest: 1 },
};

if (root) {
  // The page renders the entrance inside <main>, and the portal behind it is made inert while the
  // entrance plays. Move the entrance to <body> first, or it would be inert too (no clicks, no keys).
  if (root.parentElement !== document.body) document.body.appendChild(root);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const q = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const qa = <T extends Element>(s: string) => [...root.querySelectorAll<T>(s)];

  const layers = qa<HTMLElement>(".world > .layer[data-depth]").map((el) => ({ el, d: Number(el.dataset.depth) })).filter((l) => l.d > 0);
  const sky = q<HTMLElement>(".sky");
  const sun = q<HTMLElement>(".sun");
  const mid = q<HTMLElement>(".l-mid");
  const path = q<HTMLElement>(".l-path");
  const plate = q<HTMLElement>(".plate");
  const globe = q<HTMLElement>(".globe-wrap");
  const arcFlags = qa<HTMLElement>(".flag-arc .flag");
  const routes = qa<SVGPathElement>(".routes path");
  const nearFlag = q<HTMLElement>(".near-flag");
  const lensClouds = q<HTMLElement>(".lens-clouds");
  const dest = q<HTMLElement>(".dest");
  const flash = q<HTMLElement>(".flash");
  const copies = qa<HTMLElement>("[data-copy]");
  const prevBtn = q<HTMLButtonElement>("[data-prev]");
  const nextBtn = q<HTMLButtonElement>("[data-next]");
  const nextLabel = q<HTMLElement>(".next-label");
  const labels: string[] = JSON.parse(nextBtn.dataset.labels || "[]");
  const steps = qa<HTMLButtonElement>("[data-goto]");
  const bars = qa<HTMLElement>(".progress .bar i");
  const loader = q<HTMLElement>(".loader span");
  const portal = [document.getElementById("main"), document.querySelector(".site-top"), document.querySelector(".site-foot")].filter(Boolean) as HTMLElement[];

  // the camera: a layer at depth d moves d× the camera, scaling from the vanishing point
  const cam: Cam = { ...S[1].cam };
  const applyCam = () => {
    for (const { el, d } of layers) el.style.transform = `translate3d(${-cam.x * d}vw, ${cam.y * d}vh, 0) scale(${1 + (cam.z - 1) * d})`;
  };

  let scene = 1;
  let current: gsap.core.Timeline | null = null;
  const total = 4;

  const setUI = (n: number) => {
    root.dataset.scene = String(n);
    prevBtn.disabled = n === 1;
    nextBtn.hidden = n === total;
    if (labels[n - 1]) nextLabel.textContent = labels[n - 1];
    steps.forEach((b, i) => {
      if (i + 1 === n) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.parentElement?.classList.toggle("done", i + 1 < n);
    });
    // the progress answers at the click
    bars.forEach((bar, i) => gsap.to(bar, { scaleX: i + 1 <= n ? 1 : 0, duration: reduce ? 0 : 0.9, ease: "power3.inOut", overwrite: true }));
  };

  // the state of scene n, as tweens added to tl starting at `at` with duration D
  const stateTo = (tl: gsap.core.Timeline, n: number, at: number, D: number) => {
    const t = S[n];
    tl.to(cam, { ...t.cam, duration: D, ease: "power3.inOut", onUpdate: applyCam }, at);
    tl.to(sky, { "--s1": t.sky[0], "--s2": t.sky[1], "--s3": t.sky[2], "--s4": t.sky[3], "--s5": t.sky[4], duration: D, ease: "power2.inOut" }, at);
    tl.to(sun, { yPercent: t.sun.y, scale: t.sun.s, opacity: t.sun.o, duration: D, ease: "power2.inOut" }, at);
    tl.to(mid, { opacity: t.mid, duration: D * 0.6, ease: "power2.out" }, at + (t.mid ? D * 0.3 : 0));
    tl.to(path, { opacity: t.path, duration: D * 0.7, ease: "power2.out" }, at + (t.path > 0.5 ? D * 0.2 : 0));
    tl.to(plate, { xPercent: t.plate.x * 3, scale: t.plate.s, opacity: t.plate.o, filter: `blur(${t.plate.b}px)`, duration: D * 0.8, ease: "power3.in" }, at);
    tl.to(globe, { y: `${t.globe.y}vh`, scale: t.globe.s, opacity: t.globe.o, duration: D, ease: t.globe.s > 2 ? "power3.in" : "power3.inOut" }, at);
    tl.to(arcFlags, { opacity: t.arc, scale: t.arc ? 1 : 0.6, duration: D * 0.5, stagger: { each: 0.05, from: "center" }, ease: "power2.out" }, at + (t.arc ? D * 0.55 : 0));
    tl.to(routes, { strokeDashoffset: 1 - t.routes, duration: D * 0.7, stagger: 0.09, ease: "power2.out" }, at + (t.routes ? D * 0.6 : 0));
    tl.to(dest, { clipPath: `circle(${t.dest ? 150 : 0}% at 60% 50%)`, duration: D * 0.9, ease: "power3.inOut" }, at + (t.dest ? D * 0.35 : 0));
  };

  const copyOut = (tl: gsap.core.Timeline, n: number) => {
    const el = copies[n - 1];
    tl.to(el.querySelectorAll(".ln > span, .kicker, .scene-text, .enter"), { autoAlpha: 0, y: -14, duration: 0.35, ease: "power2.in" }, 0);
  };
  const copyIn = (tl: gsap.core.Timeline, n: number, at: number) => {
    const el = copies[n - 1];
    tl.add(() => copies.forEach((c) => { c.hidden = c !== el; }), at);
    tl.fromTo(el.querySelectorAll(".ln > span"), { yPercent: 110, autoAlpha: 1, y: 0 }, { yPercent: 0, duration: 1.1, stagger: 0.12, ease: "expo.out" }, at);
    tl.fromTo(el.querySelector(".kicker"), { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.9, ease: "expo.out" }, at - 0.1);
    tl.fromTo(el.querySelectorAll(".scene-text, .enter"), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: "expo.out" }, at + 0.25);
  };

  const go = (n: number) => {
    if (n < 1 || n > total || n === scene) return;
    const from = scene;
    scene = n;
    setUI(n);
    current?.kill();
    if (reduce) {
      const tl = gsap.timeline();
      stateTo(tl, n, 0, 0);
      copies.forEach((c) => { c.hidden = c !== copies[n - 1]; });
      gsap.set(copies[n - 1].querySelectorAll(".ln > span, .kicker, .scene-text, .enter"), { autoAlpha: 1, y: 0, yPercent: 0 });
      return;
    }
    const D = from === 1 && n === 2 ? 2 : 1.8;
    const tl = gsap.timeline();
    current = tl;
    copyOut(tl, from);
    stateTo(tl, n, 0, D);

    // scenery riding on the camera, per beat
    if (from === 1 && n === 2) {
      // a flare of sunlight crosses the lens as the camera passes her
      tl.fromTo(nearFlag, { x: 0 }, { x: "-180vw", duration: D * 0.7, ease: "power1.inOut" }, 0.15)
        .fromTo(nearFlag, { opacity: 0 }, { opacity: 0.85, duration: D * 0.2, ease: "none" }, 0.15)
        .to(nearFlag, { opacity: 0, duration: D * 0.2, ease: "none" }, 0.15 + D * 0.5);
    }
    if ((from === 2 && n === 3) || (from === 1 && n === 3)) {
      // tilting into the sky, clouds cross the lens from top to bottom
      tl.fromTo(lensClouds, { yPercent: -70, opacity: 0 }, { yPercent: 60, opacity: 1, duration: D * 0.55, ease: "power1.in" }, 0.15)
        .to(lensClouds, { opacity: 0, duration: D * 0.35, ease: "power1.out" }, 0.15 + D * 0.5);
    }
    if (n === 4 && from === 3) {
      // the globe comes to the camera; its light becomes the passage
      tl.to(flash, { opacity: 0.7, duration: 0.6, ease: "power2.in" }, D * 0.3).to(flash, { opacity: 0, duration: 0.9, ease: "power2.out" }, D * 0.3 + 0.6);
    }
    copyIn(tl, n, D * 0.62);
    if (n === total) tl.add(() => root.querySelector<HTMLElement>("[data-enter]")?.focus({ preventScroll: true }), D * 0.9);
  };

  // entering the portal: the light takes the screen and opens onto the site
  const enter = (instant = false) => {
    try { sessionStorage.setItem(KEY, "1"); } catch { /* the portal still opens */ }
    current?.kill();
    const done = () => {
      document.documentElement.classList.remove("intro-on");
      portal.forEach((el) => (el.inert = false));
      root.setAttribute("hidden", "");
      document.dispatchEvent(new CustomEvent("mda:portal"));
      document.getElementById("main")?.focus({ preventScroll: true });
    };
    if (instant || reduce) { done(); return; }
    gsap.timeline({ onComplete: done })
      .to(flash, { opacity: 1, duration: 0.6, ease: "power2.in" }, 0)
      .to(root, { clipPath: "circle(0% at 50% 50%)", duration: 1.1, ease: "power4.inOut" }, 0.6);
  };

  // start: hold the scene until the photograph is decoded (the horizon line is the loader)
  // Only while the entrance is actually showing: a returning visitor (intro already seen this
  // session) or reduced motion skips it, and the portal must stay usable.
  if (document.documentElement.classList.contains("intro-on")) portal.forEach((el) => (el.inert = true));
  applyCam();
  { const tl = gsap.timeline(); stateTo(tl, 1, 0, 0); tl.progress(1); }
  setUI(1);
  gsap.set(copies[0].querySelectorAll(".ln > span, .kicker, .scene-text"), { autoAlpha: 0 });
  gsap.set(root.querySelectorAll(".controls, .skip-intro"), { autoAlpha: 0 });

  const img = new Image();
  img.src = "/images/edicao-01-capa.webp";
  const ready = img.decode ? img.decode().catch(() => undefined) : Promise.resolve();
  if (!reduce) gsap.to(loader, { scaleX: 0.7, duration: 1.2, ease: "power2.out" });

  ready.then(() => {
    if (reduce) {
      gsap.set(copies[0].querySelectorAll(".ln > span, .kicker, .scene-text"), { autoAlpha: 1 });
      gsap.set(root.querySelectorAll(".controls, .skip-intro"), { autoAlpha: 1 });
      return;
    }
    // opening: the horizon completes, the light rises, Maria emerges from it, then her line
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    current = tl;
    tl.to(loader, { scaleX: 1, duration: 0.6, ease: "power3.inOut" }, 0)
      .to(loader, { opacity: 0, duration: 0.8 }, 0.6)
      .from(sky, { opacity: 0.4, duration: 1.6, ease: "power2.out" }, 0)
      .from(sun, { yPercent: 25, scale: 0.7, opacity: 0, duration: 2.4 }, 0.2)
      .from(plate, { opacity: 0, y: "6vh", filter: "blur(6px)", duration: 2.2, ease: "power3.out" }, 0.6)
      .from(".far-clouds", { opacity: 0, duration: 2 }, 0.4)
      .from(path, { opacity: 0, duration: 1.6 }, 0.8);
    copyIn(tl, 1, 1.4);
    tl.to(root.querySelectorAll(".controls, .skip-intro"), { autoAlpha: 1, duration: 0.9 }, 2.1);
  });

  nextBtn.addEventListener("click", () => go(scene + 1));
  prevBtn.addEventListener("click", () => go(scene - 1));
  steps.forEach((b) => b.addEventListener("click", () => go(Number(b.dataset.goto))));
  root.querySelector("[data-enter]")?.addEventListener("click", () => enter());
  root.querySelector("[data-skip]")?.addEventListener("click", () => enter(true));
  // a click on the scene itself advances (not on the text's controls)
  root.querySelector(".stage")?.addEventListener("click", () => { if (scene < total) go(scene + 1); });
  root.querySelector(".copy")?.addEventListener("click", (e) => {
    if ((e.target as Element).closest("button, a")) return;
    if (scene < total) go(scene + 1);
  });
  document.addEventListener("keydown", (e) => {
    if (!document.documentElement.classList.contains("intro-on")) return;
    const onButton = (e.target as Element)?.closest?.("button");
    if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !onButton)) { e.preventDefault(); if (scene < total) go(scene + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(scene - 1); }
    else if (e.key === "Escape") enter(true);
  });
}
