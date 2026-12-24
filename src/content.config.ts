import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const guides = defineCollection({
  loader: glob({ base: './src/content/guias', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    socialDescription: z.string().min(1).optional(),
    summary: z.string().min(1),
    category: z.string().min(1),
    navTitle: z.string().min(1).optional(),
    indexTitle: z.string().min(1).optional(),
    author: z.string().min(1),
    pubDate: z.coerce.date().optional(),
    updatedDate: z.coerce.date(),
    readingMinutes: z.number().int().positive(),
    order: z.number().int().positive(),
  }).refine((data) => !data.pubDate || data.updatedDate >= data.pubDate, {
    message: 'La actualización no puede ser anterior a la publicación.',
    path: ['updatedDate'],
  }),
});

export const collections = { guides };
