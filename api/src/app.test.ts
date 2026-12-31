import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import type { INestApplication } from '@nestjs/common';
import type { SignedIn } from './auth/auth.service.js';
import type { CommentView } from './comments/comments.service.js';
import type { Page } from './common/cursor.js';
import type { PostSource, PostSummary, PostView } from './posts/posts.service.js';

process.env.DATABASE_URL = 'pglite:memory://';
const { createApp } = await import('./app.js');
const { AuthService } = await import('./auth/auth.service.js');
const { PostsService } = await import('./posts/posts.service.js');
const { DATABASE } = await import('./db/database.js');
const { sessions } = await import('./db/schema.js');

let app: INestApplication;
let author: SignedIn;
let reader: SignedIn;

interface CallOptions {
  as?: SignedIn;
  body?: unknown;
  headers?: Record<string, string>;
}

function call(method: string, path: string, { as, body, headers }: CallOptions = {}): Promise<Response> {
  const { port } = app.getHttpServer().address() as AddressInfo;
  return fetch(`http://127.0.0.1:${port}/api${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {
      Origin: 'http://localhost:4202',
      'Content-Type': 'application/json',
      ...(as && { Cookie: `sid=${as.token}` }),
      ...headers,
    },
  });
}

async function json<T>(response: Promise<Response>, status = 200): Promise<T> {
  const result = await response;
  assert.equal(result.status, status, await result.clone().text());
  return (await result.json()) as T;
}

async function status(response: Promise<Response>): Promise<number> {
  return (await response).status;
}

const input = (changes = {}) => ({
  title: 'Um texto',
  body: 'Primeiro.\n\nSegundo.',
  tags: [],
  published: true,
  ...changes,
});

const createPost = (changes = {}, as = author) =>
  json<PostSource>(call('POST', '/me/posts', { as, body: input(changes) }), 201);

const readPost = (slug: string | null, as?: SignedIn) =>
  json<PostView>(call('GET', `/posts/${slug}`, { as }));

const comment = (blockId: string | undefined, as = reader) =>
  json<CommentView>(call('POST', `/blocks/${blockId}/comments`, { as, body: { body: 'Boa.' } }), 201);

before(async () => {
  app = await createApp();
  await app.listen(0);
  const auth = app.get(AuthService);
  author = await auth.register(
    { name: 'Ana Autora', email: 'ana@example.com', password: 'senha-de-teste-1' },
    'a',
  );
  reader = await auth.register(
    { name: 'Léo Leitor', email: 'leo@example.com', password: 'senha-de-teste-2' },
    'b',
  );
});

after(() => app.close());

test('só o dono lê, edita e apaga o próprio rascunho; para os outros ele não existe', async () => {
  const draft = await createPost({ published: false });
  assert.equal(draft.slug, null);
  assert.equal(await status(call('GET', `/me/posts/${draft.id}`, { as: reader })), 404);
  assert.equal(await status(call('PUT', `/me/posts/${draft.id}`, { as: reader, body: input() })), 404);
  assert.equal(await status(call('DELETE', `/me/posts/${draft.id}`, { as: reader })), 404);
  assert.equal(await status(call('GET', `/me/posts/${draft.id}`)), 401);
  assert.equal(await status(call('GET', `/me/posts/${draft.id}`, { as: author })), 200);
});

test('texto que voltou a ser rascunho some para os outros e continua legível para o dono', async () => {
  const post = await createPost({ title: 'Vai e volta' });
  await json(call('PUT', `/me/posts/${post.id}`, { as: author, body: input({ published: false }) }));
  assert.equal(await status(call('GET', `/posts/${post.slug}`, { as: reader })), 404);
  assert.equal(await status(call('GET', `/posts/${post.slug}`)), 404);
  assert.equal((await readPost(post.slug, author)).publishedAt, null);
  const { items } = await json<Page<PostSummary>>(call('GET', '/posts'));
  assert.ok(items.every(({ id }) => id !== post.id));
});

test('ninguém edita nem apaga texto publicado de outra pessoa', async () => {
  const post = await createPost({ title: 'Texto da Ana' });
  assert.equal(
    await status(call('PUT', `/me/posts/${post.id}`, { as: reader, body: input({ title: 'Meu' }) })),
    404,
  );
  assert.equal(await status(call('DELETE', `/me/posts/${post.id}`, { as: reader })), 404);
  assert.equal((await readPost(post.slug)).title, 'Texto da Ana');
});

test('comentário pode ser apagado por quem escreveu e pelo dono do texto, e por mais ninguém', async () => {
  const stranger = await app
    .get(AuthService)
    .register({ name: 'Outra Pessoa', email: 'outra@example.com', password: 'senha-de-teste-3' }, 'c');
  const post = await createPost();
  const [block] = (await readPost(post.slug)).blocks;
  const [first, second] = [await comment(block?.id), await comment(block?.id)];

  assert.equal(await status(call('DELETE', `/comments/${first.id}`, { as: stranger })), 404);
  assert.equal(await status(call('DELETE', `/comments/${first.id}`)), 401);
  assert.equal(await status(call('DELETE', `/comments/${first.id}`, { as: reader })), 204);
  assert.equal(await status(call('DELETE', `/comments/${second.id}`, { as: author })), 204);
  assert.equal((await readPost(post.slug)).comments.length, 0);
});

test('rascunho não recebe comentário', async () => {
  const post = await createPost();
  const [block] = (await readPost(post.slug)).blocks;
  await json(call('PUT', `/me/posts/${post.id}`, { as: author, body: input({ published: false }) }));
  assert.equal(
    await status(call('POST', `/blocks/${block?.id}/comments`, { as: reader, body: { body: 'Oi' } })),
    404,
  );
});

test('edição leva o comentário junto com o parágrafo e guarda o do parágrafo removido', async () => {
  const kept = 'O relatório soma as vendas do dia no fuso de quem está lendo.';
  const removed = 'Este trecho vai sair do texto na próxima revisão.';
  const post = await createPost({ body: `${removed}\n\n${kept}` });
  const [removedBlock, keptBlock] = (await readPost(post.slug)).blocks;
  const [lost, followed] = [await comment(removedBlock?.id), await comment(keptBlock?.id)];

  const body = 'Uma abertura nova.\n\nO relatório soma as vendas do dia no fuso horário de quem lê.';
  await json(call('PUT', `/me/posts/${post.id}`, { as: author, body: input({ body }) }));

  const view = await readPost(post.slug);
  const comments = new Map(view.comments.map((item) => [item.id, item]));
  assert.equal(comments.get(followed.id)?.blockId, view.blocks[1]?.id);
  assert.equal(comments.get(lost.id)?.blockId, null);
  assert.equal(comments.get(lost.id)?.quote, removed);
});

test('títulos repetidos ganham endereços diferentes, mesmo publicados ao mesmo tempo', async () => {
  const created = await Promise.all(Array.from({ length: 4 }, () => createPost({ title: 'Ação & Reação' })));
  assert.deepEqual(created.map(({ slug }) => slug).sort(), [
    'acao-reacao',
    'acao-reacao-2',
    'acao-reacao-3',
    'acao-reacao-4',
  ]);
});

test('trocar o título de um texto publicado não quebra o endereço', async () => {
  const post = await createPost({ title: 'Título com erro' });
  const updated = await json<PostSource>(
    call('PUT', `/me/posts/${post.id}`, { as: author, body: input({ title: 'Título certo' }) }),
  );
  assert.equal(updated.slug, 'titulo-com-erro');
});

test('sessão expirada ou encerrada deixa de valer', async () => {
  const signIn = () =>
    app.get(AuthService).login({ email: 'leo@example.com', password: 'senha-de-teste-2' }, 'd');
  const closed = await signIn();
  assert.equal(await status(call('DELETE', '/session', { as: closed })), 204);
  assert.equal(await status(call('GET', '/me/posts', { as: closed })), 401);

  const expired = await signIn();
  assert.equal(await status(call('GET', '/me/posts', { as: expired })), 200);
  await app
    .get(DATABASE)
    .update(sessions)
    .set({ expiresAt: new Date(Date.now() - 1000) });
  assert.equal(await status(call('GET', '/me/posts', { as: expired })), 401);
  assert.deepEqual(await json(call('GET', '/session', { as: expired })), { user: null });

  const auth = app.get(AuthService);
  author = await auth.login({ email: 'ana@example.com', password: 'senha-de-teste-1' }, 'e');
  reader = await signIn();
});

test('login entrega cookie httpOnly, recusa senha errada e trava depois de cinco tentativas', async () => {
  const login = (password: string) =>
    call('POST', '/session', { body: { email: 'ANA@example.com', password } });
  const accepted = await login('senha-de-teste-1');
  assert.equal(accepted.status, 200);
  assert.match(accepted.headers.get('set-cookie') ?? '', /^sid=[\w-]{43};.*HttpOnly; SameSite=Lax$/);

  const attempts = [];
  for (let attempt = 0; attempt < 6; attempt++) attempts.push(await status(login('senha errada')));
  assert.deepEqual(attempts, [401, 401, 401, 401, 401, 429]);
  assert.equal(await status(login('senha-de-teste-1')), 429);
});

test('escrita vinda de outra origem é recusada', async () => {
  const post = await createPost();
  const attack = { as: author, headers: { Origin: 'https://evil.example' } };
  assert.equal(await status(call('DELETE', `/me/posts/${post.id}`, attack)), 403);
  assert.equal(await status(call('GET', `/me/posts/${post.id}`, { as: author })), 200);
});

test('a borda recusa entrada inválida com mensagem em português', async () => {
  const cases: [string, string, unknown, string][] = [
    ['POST', '/me/posts', input({ title: ' ' }), 'Dê um título ao texto.'],
    ['POST', '/me/posts', input({ body: '  ' }), 'Escreva o texto antes de publicar.'],
    ['POST', '/me/posts', input({ body: 'a\n\n'.repeat(501) }), 'O texto passou de 500 parágrafos.'],
    ['GET', '/posts?cursor=9999-99-99T99:99:99.999Z_x', undefined, ''],
    ['POST', '/me/posts', input({ title: 'nulo \u0000' }), 'Há um caractere inválido no texto.'],
    ['GET', '/posts/%00', undefined, 'Há um caractere inválido no texto.'],
    ['GET', '/me/posts/nao-e-uuid', undefined, 'Endereço inválido.'],
  ];
  for (const [method, path, body, message] of cases) {
    const error = await json<{ message: string }>(call(method, path, { as: author, body }), 400);
    assert.ok(error.message.includes(message), error.message);
  }
});

test('a lista pagina sem repetir nem pular texto e filtra por tag e autor', async () => {
  const posts = app.get(PostsService);
  for (let index = 0; index < 12; index++) {
    await posts.create(reader.user, {
      title: `Item ${index}`,
      body: 'Corpo.',
      tags: ['c#'],
      published: true,
    });
  }
  const first = await json<Page<PostSummary>>(call('GET', `/posts?tag=${encodeURIComponent('C#')}`));
  assert.equal(first.items.length, 10);
  const next = encodeURIComponent(first.nextCursor ?? '');
  const second = await json<Page<PostSummary>>(call('GET', `/posts?author=leo-leitor&cursor=${next}`));
  assert.equal(second.nextCursor, null);
  const titles = [...first.items, ...second.items].map(({ title }) => title);
  assert.deepEqual(
    titles,
    Array.from({ length: 12 }, (_, index) => `Item ${11 - index}`),
  );
});
