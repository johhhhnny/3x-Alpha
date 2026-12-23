import { glob } from "astro/loaders";
import { defineCollection } from "astro:content";
import {
  articleSchema,
  authorSchema,
  categorySchema,
  docSchema,
  projectSchema,
  tagSchema,
  viewSchema,
} from "@/lib/schema";

const articles = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/articles" }),
  schema: ({ image }) => articleSchema(image),
});

const views = defineCollection({
  loader: glob({ pattern: "**/*.mdx", base: "./src/content/views" }),
  schema: viewSchema,
});

const categories = defineCollection({
  loader: glob({ pattern: "**/index.json", base: "./src/content/categories" }),
  schema: categorySchema,
});

const tags = defineCollection({
  loader: glob({ pattern: "**/index.json", base: "./src/content/tags" }),
  schema: tagSchema,
});

const authors = defineCollection({
  loader: glob({ pattern: "**/index.mdx", base: "./src/content/authors" }),
  schema: ({ image }) => authorSchema(image),
});

const projects = defineCollection({
  loader: glob({ pattern: "**/*.json", base: "./src/content/projects" }),
  schema: projectSchema,
});

const docs = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/docs" }),
  schema: docSchema,
});

export const collections = {
  articles,
  views,
  categories,
  tags,
  authors,
  projects,
  docs,
};
