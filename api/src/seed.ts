import { readFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { eq } from 'drizzle-orm';
import { AppModule } from './app.js';
import { registerSchema } from './auth/auth.schemas.js';
import { AuthService, type User } from './auth/auth.service.js';
import { CommentsService } from './comments/comments.service.js';
import { DATABASE, type Database } from './db/database.js';
import { posts, users } from './db/schema.js';
import type { PostInput } from './posts/posts.schemas.js';
import { type PostSource, PostsService } from './posts/posts.service.js';

const FIRST_DRAFT = 'Desabilitar o botão depois do primeiro clique resolve quase todos os casos.';
const REVISED =
  'A repetição também nasce fora do botão: um F5, um proxy no caminho ou a biblioteca de HTTP configurada para insistir quando dá timeout. Travar a tela ajuda e não basta.';

const password = registerSchema.shape.password.safeParse(process.env.SEED_PASSWORD || undefined);
if (!password.success) throw new Error('Defina SEED_PASSWORD com pelo menos 10 caracteres em api/.env');

const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const db = app.get<Database>(DATABASE);
const auth = app.get(AuthService);
const postsService = app.get(PostsService);
const comments = app.get(CommentsService);

const readText = (name: string) => readFile(new URL(`../seed/${name}.md`, import.meta.url), 'utf8');

const toInput = (title: string, body: string, tags: string[]) => ({ title, body, tags, published: true });

async function publish(author: User, input: PostInput, date: string): Promise<PostSource> {
  const post = await postsService.create(author, input);
  await db
    .update(posts)
    .set({ publishedAt: new Date(date) })
    .where(eq(posts.id, post.id));
  return post;
}

async function comment(author: User, { slug }: PostSource, excerpt: string, body: string): Promise<void> {
  const { blocks } = await postsService.read(slug ?? '', undefined);
  const block = blocks.find(({ html }) => html.includes(excerpt));
  if (!block) throw new Error(`Trecho não encontrado: ${excerpt}`);
  await comments.add(author, block.id, body);
}

async function fill(marina: User, caio: User): Promise<void> {
  const night = await publish(
    marina,
    toInput('O relatório que perdia as vendas da noite', await readText('relatorio-da-noite'), [
      'datas',
      'javascript',
    ]),
    '2026-09-14T09:10:00-03:00',
  );
  await comment(
    caio,
    night,
    'somar três horas na mão',
    'Já herdei um sistema com esse +3 em dois lugares. Um corrigia o outro.',
  );
  await comment(
    marina,
    night,
    'somar três horas na mão',
    'E quando alguém arruma só um dos dois, o relatório volta a errar.',
  );
  await comment(
    caio,
    night,
    'relógio em 21h30',
    'Vale rodar o CI em UTC também. Na minha máquina esse teste passava sem o conserto.',
  );

  const cents = await publish(
    caio,
    toInput('Centavos são inteiros', await readText('centavos-sao-inteiros'), ['dinheiro', 'javascript']),
    '2026-10-06T18:40:00-03:00',
  );
  await comment(
    marina,
    cents,
    'em três parcelas',
    'Aqui o centavo que sobra vai sempre na primeira parcela. O financeiro pediu assim.',
  );

  await publish(
    marina,
    toInput('O índice que o banco ignorou', await readText('indice-ignorado'), [
      'banco de dados',
      'postgres',
    ]),
    '2026-11-03T08:25:00-03:00',
  );

  const template = await readText('botao-duas-vezes');
  const withButton = (paragraph: string) =>
    toInput('O botão que cobrava duas vezes', template.replace('{{botao}}', paragraph), [
      'banco de dados',
      'http',
    ]);
  const button = await publish(caio, withButton(FIRST_DRAFT), '2026-12-09T12:05:00-03:00');
  await comment(
    marina,
    button,
    'Desabilitar o botão',
    'Com F5 o botão volta habilitado e o pedido sai de novo. Eu tiraria essa frase.',
  );
  await comment(
    marina,
    button,
    'antes perguntando se a chave',
    'Passei por isso num cadastro. O teste só pegou quando disparei os dois pedidos com Promise.all.',
  );
  await postsService.update(caio, button.id, withButton(REVISED));
}

const [existing] = await db.select({ id: users.id }).from(users).limit(1);
if (existing) {
  console.log('O banco já tem contas. Nada foi criado.');
} else {
  const marina = await auth.createUser({
    name: 'Marina Teles',
    email: 'marina@miniblog.test',
    password: password.data,
  });
  const caio = await auth.createUser({
    name: 'Caio Brandt',
    email: 'caio@miniblog.test',
    password: password.data,
  });
  await fill(marina, caio);
  console.log(
    '4 textos criados. Contas: marina@miniblog.test e caio@miniblog.test, com a senha de SEED_PASSWORD.',
  );
}
await app.close();
