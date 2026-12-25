import tailwindcss from "@tailwindcss/vite";
// @ts-check
import { defineConfig } from 'astro/config';
import wix from "@wix/astro";
import wixPages from "@wix/astro-pages";

import react from "@astrojs/react";
import wixHostingAdapter from "@wix/astro-wix-hosting-adapter";
import { build } from "esbuild";

// src/scripts/season.ts as one plain script, for the seasonal card to carry inline
const seasonScript = {
  name: "season-script",
  /** @param {string} id */
  resolveId: (id) => (id === "virtual:season-script" ? "\0season-script" : undefined),
  /** @param {string} id */
  async load(id) {
    if (id !== "\0season-script") return;
    const out = await build({ entryPoints: ["src/scripts/season.ts"], bundle: true, minify: true, write: false, format: "iife", target: "es2020" });
    const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
    return `export default ${JSON.stringify(`addEventListener("DOMContentLoaded",function(){${js}});`)}`;
  },
};

// https://astro.build/config
export default defineConfig({
  vite: { plugins: [tailwindcss(), seasonScript] },
  integrations: [wix(), wixPages(), react()],
  security: { checkOrigin: false },
  adapter: wixHostingAdapter(),

  image: {
    domains: ["static.wixstatic.com"],
  },

  output: "server",
});