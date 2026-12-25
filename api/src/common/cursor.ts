import { type AnyColumn, type SQL, desc, sql } from 'drizzle-orm';
import { z } from 'zod';

export const PAGE_SIZE = 10;

export const cursorSchema = z
  .templateLiteral([z.iso.datetime({ precision: 3 }), '_', z.uuid()])
  .refine((cursor) => cursor > '1970', 'Página inválida.')
  .optional();

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function newestFirst(date: AnyColumn, id: AnyColumn): SQL[] {
  return [desc(date), desc(id)];
}

export function afterCursor(date: AnyColumn, id: AnyColumn, cursor: string | undefined): SQL | undefined {
  if (!cursor) return undefined;
  const [lastDate, lastId] = cursor.split('_');
  return sql`(${date}, ${id}) < (${lastDate}::timestamptz, ${lastId}::uuid)`;
}

export function toPage<T extends { id: string }>(rows: T[], dateOf: (row: T) => Date): Page<T> {
  const items = rows.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  const nextCursor = last && rows.length > PAGE_SIZE ? `${dateOf(last).toISOString()}_${last.id}` : null;
  return { items, nextCursor };
}
