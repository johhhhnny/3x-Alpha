import type { Link } from "../types";

export const SITE = {
  title: "3x-alpha",
  description:
    "面向进阶投资者的中文财经内容空间：深度探讨杠杆 ETF、期权策略与市场洞察。先讲原理与风险，不做收益承诺。",
  author: "3x-Alpha",
  url: "https://3x-alpha.com",
  github: "https://github.com/johhhhnny/3x-Alpha",
  locale: "zh-CN",
  dir: "ltr",
  charset: "UTF-8",
  basePath: "/",
  postsPerPage: 10,
};

export const NAVIGATION_LINKS: Link[] = [
  { href: "/tqqq/", text: "TQQQ 知识库" },
  { href: "/upro/", text: "UPRO 知识库" },
  { href: "/soxl/", text: "SOXL 知识库" },
  { href: "/options/", text: "期权知识库" },
  { href: "/tqqq/tools/", text: "工具" },
  { href: "/articles/", text: "文章" },
  { href: "/search/", text: "搜索" },
  { href: "/about/", text: "关于" },
];

export const OTHER_LINKS: Link[] = [
  { href: "/about/", text: "关于本站" },
  { href: "/disclaimer/", text: "免责声明" },
  { href: "/rss.xml", text: "RSS 订阅" },
  { href: "/sitemap-index.xml", text: "站点地图" },
];

export const SOCIAL_LINKS: Link[] = [];
