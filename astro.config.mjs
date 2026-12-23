// @ts-check
import { writeFile } from "node:fs/promises";
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import keystatic from "@keystatic/astro";

// Keystatic 后台仅在本地 `astro dev` 时启用；生产构建（astro build）
// 不注册该集成，dist 中不会出现 /keystatic 路由或其 API。
const isDev = process.argv.includes("dev");
import validateInternalLinks from "./src/lib/utils/validateInternalLinks.mjs";
import {
  citationSuperscript,
  modifiedTime,
  readingTime,
} from "./src/lib/utils/remarks.mjs";
import { SITE } from "./src/lib/config";
import { articleSlugAliases } from "./src/lib/config/articleSlugAliases";
import { slug } from "github-slugger";


// 定时发布：publishedTime 在未来的文章不进 sitemap（与 src/lib/utils/published.ts 同口径）
const futureArticleSlugs = new Set(
  readdirSync(new URL("./src/content/articles/", import.meta.url), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .filter((d) => {
      const fm = readFileSync(
        new URL(`./src/content/articles/${d.name}/index.mdx`, import.meta.url),
        "utf8",
      );
      const m = fm.match(/^publishedTime:\s*(.+)$/m);
      return m && new Date(m[1].trim()).getTime() > Date.now();
    })
    .map((d) => d.name),
);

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
    ...(isDev ? [keystatic()] : []),
    sitemap({
      filter: (page) =>
        !page.includes("/search/") &&
        ![...futureArticleSlugs].some((slug) => page.includes(`/articles/${slug}/`)),
    }),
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
