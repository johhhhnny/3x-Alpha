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
    publishedTime: z.string().datetime().or(z.date()),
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
