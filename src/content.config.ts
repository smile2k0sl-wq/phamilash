import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    excerpt: z.string(),
    category: z.string(),
    publishedAt: z.string(),
    readTimeMinutes: z.number(),
    author: z.string().default('Phami Lash Editorial Team'),
  }),
});

export const collections = { blog };
