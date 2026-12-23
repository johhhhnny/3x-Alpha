import { getCollection, type CollectionEntry } from "astro:content";
import type { KnowledgeBaseId } from "@/lib/config/knowledgeBases";

export type DocEntry = CollectionEntry<"docs">;

/** 按 frontmatter 的 project 字段过滤（docs 目录名与 project 一致），按 order 排序。 */
export async function getKnowledgeBaseDocs(
  project: KnowledgeBaseId,
): Promise<DocEntry[]> {
  return (await getCollection("docs", (d) => d.data.project === project)).sort(
    (a, b) => a.data.order - b.data.order,
  );
}

/** doc id 形如 "tqqq/what-is-tqqq"，去掉项目目录前缀得到站内 slug。 */
export function docSlug(id: string): string {
  const slash = id.indexOf("/");
  return slash >= 0 ? id.slice(slash + 1) : id;
}

export function groupDocsBySection(docs: DocEntry[]) {
  const sections: { name: string; items: DocEntry[] }[] = [];
  for (const doc of docs) {
    let group = sections.find((s) => s.name === doc.data.section);
    if (!group) {
      group = { name: doc.data.section, items: [] };
      sections.push(group);
    }
    group.items.push(doc);
  }
  return sections;
}
