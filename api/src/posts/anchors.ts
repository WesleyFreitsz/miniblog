const MIN_SIMILARITY = 0.5;

/** For each new paragraph, the index of the old paragraph it continues, or undefined when it is new. */
export function matchParagraphs(before: string[], after: string[]): (number | undefined)[] {
  const matches = new Array<number | undefined>(after.length).fill(undefined);
  const freeBefore = new Set(before.keys());
  const freeAfter = new Set(after.keys());
  const link = (from: number, to: number) => {
    matches[to] = from;
    freeBefore.delete(from);
    freeAfter.delete(to);
  };

  for (const [to, text] of after.entries()) {
    const from = [...freeBefore].find((index) => before[index] === text);
    if (from !== undefined) link(from, to);
  }

  const wordsBefore = new Map([...freeBefore].map((index) => [index, countWords(before[index] ?? '')]));
  const wordsAfter = new Map([...freeAfter].map((index) => [index, countWords(after[index] ?? '')]));
  const candidates = [...wordsBefore]
    .flatMap(([from, fromWords]) =>
      [...wordsAfter].map(([to, toWords]) => ({ from, to, score: similarity(fromWords, toWords) })),
    )
    .filter(({ score }) => score >= MIN_SIMILARITY)
    .sort((a, b) => b.score - a.score || Math.abs(a.from - a.to) - Math.abs(b.from - b.to));
  for (const { from, to } of candidates) {
    if (freeBefore.has(from) && freeAfter.has(to)) link(from, to);
  }
  return matches;
}

function countWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

function similarity(a: Map<string, number>, b: Map<string, number>): number {
  const total = sum(a.values()) + sum(b.values());
  if (total === 0) return 0;
  const shared = sum([...a].map(([word, count]) => Math.min(count, b.get(word) ?? 0)));
  return (2 * shared) / total;
}

function sum(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) total += value;
  return total;
}
