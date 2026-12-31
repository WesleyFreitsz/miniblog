import { randomBytes } from 'node:crypto';

export function slugify(text: string, fallback: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '');
  return slug || fallback;
}

export function* slugCandidates(text: string, fallback: string): Generator<string, never> {
  const base = slugify(text, fallback);
  yield base;
  for (let suffix = 2; suffix <= 9; suffix++) yield `${base}-${suffix}`;
  while (true) yield `${base}-${randomBytes(4).toString('hex')}`;
}
