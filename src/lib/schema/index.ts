import { reference, z } from "astro:content";
import type { ImageFunction } from "astro:content";

export const articleSchema = (image: ImageFunction) =>
  z.object({
    isDraft: z.boolean().default(false),
    cover: z.union([image(), z.string().url()]).optional(),
    cover_alt: z.string().optional(),
    title: z.string().max(80),
    description: z.string().max(200),
    category: z.array(reference("categories")).min(1),
    tags: z.array(z.string()).default([]),
    authors: z.array(reference("authors")).min(1),
    // Keystatic 后台保存的 datetime 为无时区格式（2026-12-23T00:59），按 UTC 解释；
    // 手写文件可用带 Z 的完整 ISO。统一输出 Date。
    publishedTime: z
      .union([z.date(), z.string()])
      .transform((v) =>
        typeof v === "string" && /T\d{2}:\d{2}$/.test(v)
          ? new Date(`${v}:00Z`)
          : new Date(v),
      ),
  });

export const viewSchema = z.object({
  title: z.string(),
  description: z.string(),
  blocks: z.array(z.any()).default([]),
});

export const categorySchema = z.object({
  title: z.string(),
  path: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "path must be a slug"),
});

export const tagSchema = z.object({
  title: z.string(),
});

export const authorSchema = (image: ImageFunction) =>
  z.object({
    name: z.string(),
    job: z.string(),
    avatar: z.union([image(), z.string().url()]).optional(),
    bio: z.string(),
    social: z
      .array(
        z.object({
          name: z.string(),
          url: z.string(),
          icon: z.string(),
        }),
      )
      .default([]),
  });

export const projectSchema = z.object({
  name: z.string(),
  description: z.string(),
  status: z.enum(["active", "planned", "archived"]).default("active"),
  order: z.number().default(0),
  tickers: z.array(z.string()).default([]),
});

export const docSchema = z.object({
  title: z.string(),
  description: z.string(),
  project: z.string(),
  section: z.string(),
  order: z.number(),
  level: z.enum(["基础", "进阶", "深入"]).default("基础"),
  tickers: z.array(z.string()).default([]),
  publishedAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  reviewedAt: z.coerce.date(),
  references: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().url(),
      }),
    )
    .default([]),
  riskNote: z.string().optional(),
});
