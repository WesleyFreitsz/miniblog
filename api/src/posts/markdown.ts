import { marked } from 'marked';
import sanitizeHtml from 'sanitize-html';

export interface RenderedBlock {
  html: string;
  text: string;
}

const MAX_EMPHASIS_MARKS = 400;

// shortcut: a paragraph with over 400 loose *, _ or ~ gets no emphasis, drop when marked stops being quadratic on them
marked.use({
  hooks: {
    emStrongMask: (text) =>
      (text.match(/[*_~]/g)?.length ?? 0) > MAX_EMPHASIS_MARKS ? text.replace(/[*_~]/g, 'a') : text,
  },
});

const policy: sanitizeHtml.IOptions = {
  allowedTags: [
    'p',
    'h2',
    'h3',
    'h4',
    'ul',
    'ol',
    'li',
    'blockquote',
    'pre',
    'code',
    'hr',
    'br',
    'img',
    'a',
    'em',
    'strong',
    'del',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
  ],
  allowedAttributes: { a: ['href', 'title', 'rel'], img: ['src', 'alt', 'title'], ol: ['start'] },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['https'] },
  allowProtocolRelative: false,
  transformTags: {
    h1: 'h2',
    a: sanitizeHtml.simpleTransform('a', { rel: 'nofollow noopener' }),
  },
};

export function renderBlocks(markdown: string): RenderedBlock[] {
  return marked
    .lexer(markdown)
    .map((token) => sanitizeHtml(marked.parser([token]), policy).trim())
    .filter((html) => html !== '')
    .map((html) => ({ html, text: toText(html) }));
}

function toText(html: string): string {
  return sanitizeHtml(html.replaceAll('<br />', ' '), { allowedTags: [], allowedAttributes: {} })
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim();
}
