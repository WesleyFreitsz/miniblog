const PENS = 6;

export const hash = (text: string): number =>
  [...text].reduce((sum, letter) => (sum * 31 + (letter.codePointAt(0) ?? 0)) >>> 0, 7);

// shortcut: six pens, so two people can share a color, store the pen on the account when that confuses readers
export const penOf = (handle: string): number => hash(handle) % PENS;
