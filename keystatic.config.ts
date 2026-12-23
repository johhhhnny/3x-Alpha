// Keystatic 本地后台配置（仅 astro dev 时启用，见 astro.config.mjs）。
// storage 为 local：直接读写本仓库的 MDX/JSON 文件，不接 GitHub 云端，
// 保存后用 git diff 检查、再手动 commit/push。生产构建不包含后台路由。
import { collection, config, fields } from "@keystatic/core";

const content = fields.mdx({ label: "正文", extension: "mdx" });

const docSchema = (project: string) => ({
  title: fields.slug({ name: { label: "标题" } }),
  description: fields.text({ label: "描述", multiline: true }),
  project: fields.text({
    label: "所属知识库（project）",
    defaultValue: project,
    description: "与目录名一致，如 tqqq / upro / soxl / options，一般不要改。",
  }),
  section: fields.text({ label: "章节（section）" }),
  order: fields.integer({ label: "目录顺序（order）" }),
  level: fields.select({
    label: "难度（level）",
    options: [
      { label: "基础", value: "基础" },
      { label: "进阶", value: "进阶" },
      { label: "深入", value: "深入" },
    ],
    defaultValue: "基础",
  }),
  tickers: fields.array(fields.text({ label: "代码" }), {
    label: "相关代码（tickers）",
    itemLabel: (props) => props.value || "代码",
  }),
  publishedAt: fields.date({ label: "发布日期（publishedAt）" }),
  updatedAt: fields.date({ label: "更新日期（updatedAt）" }),
  reviewedAt: fields.date({ label: "复核日期（reviewedAt）" }),
  references: fields.array(
    fields.object({
      title: fields.text({ label: "标题" }),
      url: fields.url({ label: "链接" }),
    }),
    {
      label: "参考文献（references，正文用 [n] 引用）",
      itemLabel: (props) => props.fields.title.value || "参考文献",
    },
  ),
  riskNote: fields.text({ label: "风险提示（riskNote）", multiline: true }),
  content,
});

const docsCollection = (label: string, project: string) =>
  collection({
    label,
    slugField: "title",
    path: `src/content/docs/${project}/*`,
    format: { contentField: "content" },
    entryLayout: "content",
    columns: ["title", "section", "order"],
    schema: docSchema(project),
  });

export default config({
  storage: { kind: "local" },
  ui: {
    brand: { name: "3x-Alpha 后台（本地）" },
    navigation: {
      内容: ["articles", "tqqqDocs", "uproDocs", "soxlDocs", "optionsDocs"],
      基础数据: ["categories", "tags", "authors", "projects", "views"],
    },
  },
  collections: {
    articles: collection({
      label: "栏目文章",
      slugField: "title",
      path: "src/content/articles/*/",
      format: { contentField: "content" },
      entryLayout: "content",
      columns: ["title", "publishedTime"],
      schema: {
        title: fields.slug({ name: { label: "标题" } }),
        description: fields.text({ label: "描述", multiline: true }),
        cover: fields.text({
          label: "封面路径（cover）",
          description: "默认 WebP：如 @assets/images/articles/<slug>/cover.webp（1600×900、<300KB），可留空（留空则不渲染封面）。",
        }),
        cover_alt: fields.text({ label: "封面替代文本（cover_alt）" }),
        category: fields.multiRelationship({
          label: "栏目（category）",
          collection: "categories",
          validation: { length: { min: 1 } },
        }),
        tags: fields.multiRelationship({
          label: "标签（tags）",
          collection: "tags",
        }),
        authors: fields.multiRelationship({
          label: "作者（authors）",
          collection: "authors",
          validation: { length: { min: 1 } },
        }),
        publishedTime: fields.datetime({ label: "发布时间（publishedTime）" }),
        isDraft: fields.checkbox({
          label: "草稿（isDraft，勾选后不发布）",
          defaultValue: false,
        }),
        content,
      },
    }),
    tqqqDocs: docsCollection("知识库 · TQQQ", "tqqq"),
    uproDocs: docsCollection("知识库 · UPRO", "upro"),
    soxlDocs: docsCollection("知识库 · SOXL", "soxl"),
    optionsDocs: docsCollection("知识库 · 期权", "options"),
    categories: collection({
      label: "栏目分类",
      slugField: "title",
      path: "src/content/categories/*/",
      format: "json",
      schema: {
        title: fields.slug({ name: { label: "名称" } }),
        path: fields.text({
          label: "路径（path，与目录名一致）",
        }),
      },
    }),
    tags: collection({
      label: "标签",
      slugField: "title",
      path: "src/content/tags/*/",
      format: "json",
      schema: {
        title: fields.slug({ name: { label: "名称" } }),
      },
    }),
    authors: collection({
      label: "作者",
      slugField: "name",
      path: "src/content/authors/*/",
      format: { contentField: "content" },
      schema: {
        name: fields.slug({ name: { label: "姓名" } }),
        job: fields.text({ label: "头衔（job）" }),
        avatar: fields.text({
          label: "头像路径（avatar）",
          description: "默认 WebP：如 @assets/images/authors/<id>/avatar.webp。",
        }),
        bio: fields.text({ label: "简介（bio）", multiline: true }),
        social: fields.array(
          fields.object({
            name: fields.text({ label: "名称" }),
            url: fields.url({ label: "链接" }),
            icon: fields.text({ label: "图标名" }),
          }),
          {
            label: "社交链接（social）",
            itemLabel: (props) => props.fields.name.value || "链接",
          },
        ),
        content,
      },
    }),
    projects: collection({
      label: "知识库项目",
      slugField: "name",
      path: "src/content/projects/*",
      format: "json",
      columns: ["name", "status", "order"],
      schema: {
        name: fields.slug({ name: { label: "名称" } }),
        description: fields.text({ label: "描述", multiline: true }),
        status: fields.select({
          label: "状态（status）",
          options: [
            { label: "active", value: "active" },
            { label: "planned", value: "planned" },
            { label: "archived", value: "archived" },
          ],
          defaultValue: "active",
        }),
        order: fields.integer({ label: "顺序（order）" }),
        tickers: fields.array(fields.text({ label: "代码" }), {
          label: "相关代码（tickers）",
          itemLabel: (props) => props.value || "代码",
        }),
      },
    }),
    views: collection({
      label: "页面文案（views）",
      slugField: "title",
      path: "src/content/views/*",
      format: { contentField: "content" },
      schema: {
        title: fields.slug({ name: { label: "标题" } }),
        description: fields.text({ label: "描述", multiline: true }),
        // blocks 目前未使用（恒为 []），后台不展示、原样保留。
        blocks: fields.ignored(),
        content,
      },
    }),
  },
});
