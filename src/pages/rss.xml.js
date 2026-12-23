import rss from "@astrojs/rss";
import { isPublished } from "../lib/utils/published";
import { getCollection } from "astro:content";
import { SITE } from "../lib/config";

export async function GET(context) {
  const articles = (await getCollection("articles")).filter(isPublished);
  const docs = await getCollection("docs");
  const items = [
    ...articles.map((a) => ({
      title: a.data.title,
      pubDate: new Date(a.data.publishedTime),
      description: a.data.description,
      link: `/articles/${a.id}/`,
      categories: (a.data.category ?? []).map((c) => (typeof c === "string" ? c : c.id)),
    })),
    ...docs.map((d) => ({
      title: `[${d.data.project.toUpperCase()} 知识库] ${d.data.title}`,
      pubDate: d.data.publishedAt,
      description: d.data.description,
      link: `/${d.data.project}/${d.id.replace(new RegExp(`^${d.data.project}/`), "")}/`,
      categories: [`${d.data.project.toUpperCase()} 知识库`],
    })),
  ].sort((a, b) => b.pubDate - a.pubDate);
  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site || SITE.url,
    items,
    customData: `<language>zh-CN</language><lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
  });
}
