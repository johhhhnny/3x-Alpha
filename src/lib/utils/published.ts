// 定时发布：publishedTime 在未来的文章，生产构建时不进任何列表/RSS/搜索/sitemap
// （文章页本身仍生成但 noindex，软隐藏，保证已发布文章的系列内链不断）。
// 本地 dev 全部可见，方便预览检查排期中的文章。
// 注意：静态站需在发布时间后重新构建才会自动上线（见 README「定时发布」）。
export function isPublished(article: {
  data: { isDraft?: boolean; publishedTime: Date | string };
}): boolean {
  if (article.data.isDraft) return false;
  if (import.meta.env.DEV) return true;
  return new Date(article.data.publishedTime).getTime() <= Date.now();
}

export function isFuture(article: {
  data: { publishedTime: Date | string };
}): boolean {
  return new Date(article.data.publishedTime).getTime() > Date.now();
}
