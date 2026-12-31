import { z } from 'zod';
import { cursorSchema } from '../common/cursor.js';

const tag = z
  .string()
  .transform((value) => value.trim().toLowerCase().replace(/^#\s*/, ''))
  .pipe(z.string().min(1, 'Há uma tag vazia.').max(30, 'Cada tag pode ter até 30 caracteres.'));

export const markdownSchema = z
  .string('O texto precisa ser enviado.')
  .max(50_000, 'O texto passou de 50 mil caracteres.');

export const postSchema = z
  .object({
    title: z
      .string('Dê um título ao texto.')
      .trim()
      .min(1, 'Dê um título ao texto.')
      .max(160, 'Título longo demais.'),
    body: markdownSchema,
    tags: z
      .array(tag)
      .max(5, 'Use no máximo 5 tags.')
      .transform((tags) => [...new Set(tags)]),
    published: z.boolean('Diga se o texto é rascunho ou publicado.'),
  })
  .refine(({ published, body }) => !published || body.trim() !== '', 'Escreva o texto antes de publicar.');
export type PostInput = z.infer<typeof postSchema>;

export const listSchema = z.object({
  cursor: cursorSchema,
  tag: tag.optional(),
  author: z.string().max(100).optional(),
});
export type ListQuery = z.infer<typeof listSchema>;
