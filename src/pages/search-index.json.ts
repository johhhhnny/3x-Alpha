import type { APIRoute } from "astro";
import { isPublished } from "../lib/utils/published";
import { getCollection } from "astro:content";

// 构建期生成的轻量全文索引：dev 与生产构建都可用，
// 不依赖 Pagefind（其索引只在 astro build 的 dist 里生成，dev 下不存在）。
export const prerender = true;

function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*_~|\\-]{2,}/g, " ")
    .replace(/[#>*_`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const KB_NAMES: Record<string, string> = {
  tqqq: "TQQQ 知识库",
  upro: "UPRO 知识库",
  soxl: "SOXL 知识库",
  options: "期权知识库",
};

export const GET: APIRoute = async () => {
  const [docs, articles] = await Promise.all([
    getCollection("docs"),
    getCollection("articles"),
  ]);

  const entries = [
    ...docs.map((d) => {
      const slug = d.id.split("/").pop();
      return {
        title: d.data.title,
        description: d.data.description ?? "",
        url: `/${d.data.project}/${slug}/`,
        kind: KB_NAMES[d.data.project] ?? "知识库",
        text: stripMarkdown(d.body ?? ""),
      };
    }),
    ...articles
      .filter(isPublished)
      .map((a) => ({
        title: a.data.title,
        description: a.data.description ?? "",
        url: `/articles/${a.id}/`,
        kind: "文章",
        text: stripMarkdown(a.body ?? ""),
      })),
  ];

  return new Response(JSON.stringify(entries), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
};
