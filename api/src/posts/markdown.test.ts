import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderBlocks } from './markdown.js';

const render = (markdown: string) =>
  renderBlocks(markdown)
    .map(({ html }) => html)
    .join('\n');

const payloads = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '<svg onload=alert(1)><a xlink:href="javascript:alert(1)">x</a></svg>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<p style="position:fixed" onclick="alert(1)">oi</p>',
  '[clique](javascript:alert(1))',
  '[clique](JaVaScRiPt&colon;alert(1))',
  '![x](data:text/html;base64,PHNjcmlwdD4=)',
  '<a href="//evil.example">x</a>',
  '<math><mtext></p><script>alert(1)</script>',
  '<form action="/api/session"><input name="email"></form>',
];

for (const payload of payloads) {
  test(`neutraliza ${payload}`, () => {
    const html = render(`antes\n\n${payload}\n\ndepois`);
    assert.doesNotMatch(html, /<(script|svg|iframe|math|form|input|style)/i);
    assert.doesNotMatch(html, /<[^>]*(\son\w+|\sstyle|srcdoc|javascript|data:|"\/\/)/i);
    assert.match(html, /<p>antes<\/p>/);
    assert.match(html, /<p>depois<\/p>/);
  });
}

test('texto feito para travar a formatação responde logo', () => {
  const start = performance.now();
  for (const unit of ['1.__', '!~a~~']) renderBlocks(unit.repeat(10_000));
  assert.ok(performance.now() - start < 3000);
});

test('mantém a formatação permitida e extrai o texto de cada bloco', () => {
  const blocks = renderBlocks(
    '# Título\n\nUm **teste** com `a < b && c`.\n\n---\n\numa linha  \noutra linha\n\n- um\n- dois',
  );
  assert.deepEqual(
    blocks.map(({ text }) => text),
    ['Título', 'Um teste com a < b && c.', '', 'uma linha outra linha', 'um dois'],
  );
  assert.equal(blocks[0]?.html, '<h2>Título</h2>');
  assert.equal(blocks[1]?.html, '<p>Um <strong>teste</strong> com <code>a &lt; b &amp;&amp; c</code>.</p>');
});
