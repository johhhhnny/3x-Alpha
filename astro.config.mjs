// @ts-check
import { writeFile } from "node:fs/promises";
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import pagefind from "astro-pagefind";
import validateInternalLinks from "./src/lib/utils/validateInternalLinks.mjs";
import {
  citationSuperscript,
  modifiedTime,
  readingTime,
} from "./src/lib/utils/remarks.mjs";
import { SITE } from "./src/lib/config";
import { articleSlugAliases } from "./src/lib/config/articleSlugAliases";
import { slug } from "github-slugger";

export default defineConfig({
  site: SITE.url,
  base: SITE.basePath,
  adapter: cloudflare({ imageService: "compile" }),
  markdown: {
    remarkPlugins: [readingTime, modifiedTime, citationSuperscript],
  },
  integrations: [
    mdx(),
    react(),
    sitemap({ filter: (page) => !page.includes("/search/") }),
    pagefind(),
    {
      name: "trailing-slash-redirects",
      hooks: {
        "astro:build:done": async ({ dir, pages }) => {
          await validateInternalLinks({
            dir,
            siteUrl: SITE.url,
            basePath: SITE.basePath,
            articleSlugAliases,
          });
          const paths = new Set(
            pages
              .map(({ pathname }) => pathname.replace(/\/+$/, ""))
              .filter((pathname) => pathname && !/\.[^/]+$/.test(pathname)),
          );
          const redirects = [...paths].map(
            (pathname) => `/${pathname} /${pathname}/ 301`,
          );
          if (redirects.length > 2000) {
            throw new Error("Cloudflare supports at most 2000 static redirects.");
          }
          await writeFile(new URL("_redirects", dir), `${redirects.join("\n")}\n`);
        },
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
