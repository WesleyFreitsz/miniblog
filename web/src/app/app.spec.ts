import {
  HttpErrorResponse,
  type HttpInterceptorFn,
  type HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { isObservable, type Observable, of, Subject, throwError } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { expireSession } from './core/auth';
import type { Author, MarginComment, Post, PostSource } from './core/models';

registerLocaleData(localePt);

const marina: Author = { name: 'Marina Teles', handle: 'marina-teles' };
const caio: Author = { name: 'Caio Brandt', handle: 'caio-brandt' };

const comment = (changes: Partial<MarginComment>): MarginComment => ({
  id: 'c1',
  blockId: 'b1',
  quote: 'Primeiro.',
  body: 'Boa explicação.',
  createdAt: '2026-10-06T21:40:00.000Z',
  author: marina,
  canDelete: false,
  ...changes,
});

const post: Post = {
  id: 'p1',
  slug: 'um-texto',
  title: 'Um texto',
  tags: ['datas', 'javascript', 'testes'],
  publishedAt: '2026-10-06T21:40:00.000Z',
  updatedAt: '2026-10-06T21:40:00.000Z',
  author: caio,
  blocks: [
    { id: 'b1', html: '<p>Primeiro.</p>', commentable: true },
    { id: 'b2', html: '<p>Segundo.</p>', commentable: true },
    { id: 'b3', html: '<hr />', commentable: false },
  ],
  comments: [
    comment({}),
    comment({ id: 'c2', blockId: null, quote: 'Saiu do texto.', body: 'Comentário antigo.' }),
  ],
};

const source: PostSource = {
  id: 'p1',
  slug: null,
  title: 'Rascunho',
  body: 'Corpo.',
  tags: [],
  publishedAt: null,
  updatedAt: '2026-10-06T21:40:00.000Z',
};

let requests: HttpRequest<unknown>[];
let user: Author | null;
let replies: Record<string, unknown>;

const fakeApi: HttpInterceptorFn = (request) => {
  requests.push(request);
  const reply = replies[`${request.method} ${request.url}`];
  if (reply === undefined) throw new Error(`Sem resposta para ${request.method} ${request.url}`);
  if (isObservable(reply)) return reply as Observable<HttpResponse<unknown>>;
  if (typeof reply === 'number') {
    return throwError(() => new HttpErrorResponse({ status: reply, error: { message: `Erro ${reply}` } }));
  }
  return of(new HttpResponse({ body: reply }));
};

function configure(wide = true): void {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: wide }));
  replies['GET /api/session'] ??= { user };
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes, withComponentInputBinding()),
      provideHttpClient(withInterceptors([expireSession, fakeApi])),
      { provide: LOCALE_ID, useValue: 'pt-BR' },
    ],
  });
}

async function visit(
  url: string,
  wide = true,
): Promise<{ harness: RouterTestingHarness; page: HTMLElement }> {
  configure(wide);
  const harness = await RouterTestingHarness.create(url);
  await harness.fixture.whenStable();
  return { harness, page: harness.fixture.nativeElement as HTMLElement };
}

const text = (root: ParentNode | null | undefined) =>
  (root as HTMLElement | null)?.textContent?.replace(/\s+/g, ' ').trim();

const button = (root: ParentNode, label: string) =>
  [...root.querySelectorAll('button')].find((item) => text(item) === label || item.ariaLabel === label);

const type = (page: HTMLElement, value: string) => {
  const title = page.querySelector<HTMLInputElement>('#title');
  if (!title) throw new Error('campo de título ausente');
  title.value = value;
  title.dispatchEvent(new Event('input'));
};

beforeEach(() => {
  requests = [];
  user = null;
  replies = { 'GET /api/posts/um-texto': post, 'POST /api/preview': { html: '<p>Corpo.</p>' } };
});

afterEach(() => vi.unstubAllGlobals());

describe('cabeçalho', () => {
  it('sair encerra a sessão e troca os links', async () => {
    user = marina;
    replies['DELETE /api/session'] = null;
    replies['GET /api/posts'] = { items: [], nextCursor: null };
    configure();
    const fixture = TestBed.createComponent(App);
    const page = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect([...page.querySelectorAll('nav > *')].map(text)).toEqual(['Escrever', 'Meus textos', 'Sair']);
    button(page, 'Sair')?.click();
    await fixture.whenStable();
    expect([...page.querySelectorAll('nav > *')].map(text)).toEqual(['Entrar', 'Criar conta']);
  });

  it('quem entrou por outra aba é reconhecido ao voltar para esta', async () => {
    configure();
    const fixture = TestBed.createComponent(App);
    const page = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(button(page, 'Sair')).toBeUndefined();
    replies['GET /api/session'] = { user: marina };
    window.dispatchEvent(new Event('focus'));
    await fixture.whenStable();
    expect(button(page, 'Sair')).toBeDefined();
  });
});

describe('leitura', () => {
  it('na tela larga, o comentário fica no mesmo bloco do parágrafo e o perdido vai para o fim', async () => {
    const { page } = await visit('/texto/um-texto');
    const [first, second] = page.querySelectorAll('.block');
    expect(text(first?.querySelector('.beside'))).toContain('Boa explicação.');
    expect(second?.querySelector('app-notes')).toBeNull();
    expect(text(page.querySelector('.orphans'))).toMatch(
      /versão anterior.*Saiu do texto\..*Comentário antigo\./,
    );
    expect(text(page.querySelector('app-byline'))).toBe('Por Caio Brandt sobre datas, javascript e testes');
    expect(page.querySelectorAll('.mark')).toHaveLength(2);
  });

  it('na tela larga, o topo da margem conta os comentários e leva ao primeiro bilhete', async () => {
    replies['GET /api/posts/um-texto'] = {
      ...post,
      comments: [comment({ blockId: 'b2' }), comment({ id: 'c2' })],
    };
    const { page: occupied } = await visit('/texto/um-texto');
    expect(occupied.querySelector('.summary')).toBeNull();

    TestBed.resetTestingModule();
    replies['GET /api/posts/um-texto'] = { ...post, comments: [comment({ blockId: 'b2' })] };
    const { page } = await visit('/texto/um-texto');
    expect(text(page.querySelector('.summary .count'))).toBe('1 comentário');
    button(page, 'Ver o comentário')?.click();
    expect(text(document.activeElement)).toContain('Boa explicação.');
  });

  it('na tela estreita, o marcador conta os comentários e abre a conversa abaixo do parágrafo', async () => {
    const { harness, page } = await visit('/texto/um-texto', false);
    expect(page.querySelector('.block app-notes')).toBeNull();
    const mark = button(page, 'Ver 1 comentário deste parágrafo');
    expect(text(mark)).toBe('1');
    mark?.click();
    await harness.fixture.whenStable();
    expect(text(page.querySelector('.block .prose + app-notes'))).toContain('Boa explicação.');
    expect(mark?.getAttribute('aria-expanded')).toBe('true');
  });

  it('visitante recebe o caminho para entrar e voltar ao texto', async () => {
    const { harness, page } = await visit('/texto/um-texto');
    page.querySelectorAll<HTMLButtonElement>('.mark')[1]?.click();
    await harness.fixture.whenStable();
    expect(page.querySelector('.beside a[href^="/entrar"]')?.getAttribute('href')).toBe(
      '/entrar?volta=%2Ftexto%2Fum-texto',
    );
  });

  it('quem entrou comenta e vê o comentário ao lado do parágrafo', async () => {
    user = marina;
    replies['POST /api/blocks/b2/comments'] = comment({
      id: 'c3',
      blockId: 'b2',
      body: 'Anotado.',
      canDelete: true,
    });
    const { harness, page } = await visit('/texto/um-texto');
    page.querySelectorAll<HTMLButtonElement>('.mark')[1]?.click();
    await harness.fixture.whenStable();
    const field = page.querySelector('textarea');
    expect(document.activeElement).toBe(field);
    if (field) field.value = 'Anotado.';
    button(page, 'Comentar')?.click();
    await harness.fixture.whenStable();
    expect(requests.at(-1)?.body).toEqual({ body: 'Anotado.' });
    expect(text(page.querySelectorAll('.block')[1]?.querySelector('.beside'))).toContain('Anotado.');
    expect(page.querySelector('textarea')).toBeNull();
  });

  it('sessão vencida não apaga o comentário que estava sendo escrito', async () => {
    user = marina;
    replies['POST /api/blocks/b2/comments'] = 401;
    const { harness, page } = await visit('/texto/um-texto');
    page.querySelectorAll<HTMLButtonElement>('.mark')[1]?.click();
    await harness.fixture.whenStable();
    const field = page.querySelector('textarea');
    if (field) field.value = 'Não me perca.';
    button(page, 'Comentar')?.click();
    await harness.fixture.whenStable();
    expect(page.querySelector('textarea')?.value).toBe('Não me perca.');
    expect(text(page.querySelector('[role=alert]'))).toContain('Sua sessão acabou');
    button(page, 'Cancelar')?.click();
    await harness.fixture.whenStable();
    page.querySelectorAll<HTMLButtonElement>('.mark')[1]?.click();
    await harness.fixture.whenStable();
    expect(page.querySelector('textarea')).toBeNull();
  });
});

describe('escrita', () => {
  beforeEach(() => {
    user = caio;
    replies['GET /api/me/posts/p1'] = source;
  });

  it('visitante é levado para entrar antes de escrever', async () => {
    user = null;
    await visit('/escrever/p1');
    expect(TestBed.inject(Router).url).toBe('/entrar?volta=%2Fescrever%2Fp1');
  });

  it('o primeiro botão do formulário salva como rascunho, então Enter nunca publica', async () => {
    replies['PUT /api/me/posts/p1'] = { ...source, title: 'Novo' };
    const { harness, page } = await visit('/escrever/p1');
    type(page, 'Novo');
    expect(page.querySelector<HTMLInputElement>('#title')?.required).toBe(true);
    page.querySelector<HTMLButtonElement>('form button')?.click();
    await harness.fixture.whenStable();
    expect(requests.at(-1)?.body).toEqual({ title: 'Novo', body: 'Corpo.', tags: [], published: false });
  });

  it('erro ao salvar mantém o texto na tela e pede confirmação antes de sair', async () => {
    replies['PUT /api/me/posts/p1'] = 500;
    replies['GET /api/posts'] = { items: [], nextCursor: null };
    const { harness, page } = await visit('/escrever/p1');
    type(page, 'Não me perca');
    button(page, 'Salvar rascunho')?.click();
    await harness.fixture.whenStable();
    expect(text(page.querySelector('[role=alert]'))).toBe('Erro 500');
    expect(page.querySelector<HTMLInputElement>('#title')?.value).toBe('Não me perca');

    const ask = vi.fn(() => false);
    vi.stubGlobal('confirm', ask);
    await TestBed.inject(Router).navigateByUrl('/');
    expect(ask).toHaveBeenCalledOnce();
    expect(TestBed.inject(Router).url).toBe('/escrever/p1');
  });
});

describe('primeiro salvamento', () => {
  const answer = new Subject<HttpResponse<PostSource>>();

  it('quem continua digitando durante o envio não perde o que escreveu', async () => {
    user = caio;
    replies['POST /api/me/posts'] = answer;
    replies['PUT /api/me/posts/p1'] = source;
    replies['GET /api/me/posts/p1'] = source;
    const ask = vi.fn(() => true);
    vi.stubGlobal('confirm', ask);
    const { harness, page } = await visit('/escrever');
    type(page, 'Rascunho');
    button(page, 'Salvar rascunho')?.click();
    type(page, 'Rascunho com mais uma palavra');
    answer.next(new HttpResponse({ body: source }));
    answer.complete();
    await harness.fixture.whenStable();
    expect(ask).not.toHaveBeenCalled();
    expect(page.querySelector<HTMLInputElement>('#title')?.value).toBe('Rascunho com mais uma palavra');

    button(page, 'Salvar rascunho')?.click();
    await harness.fixture.whenStable();
    expect(requests.filter(({ method, url }) => method === 'POST' && url === '/api/me/posts')).toHaveLength(
      1,
    );
    expect(TestBed.inject(Router).url).toBe('/escrever/p1');
  });
});

describe('listas', () => {
  it('mostra data, título e autoria, e leva o cursor para o endereço', async () => {
    replies['GET /api/posts'] = { items: [{ ...post, commentCount: 2 }], nextCursor: 'cursor' };
    const { page } = await visit('/tag/c%23');
    expect(requests.find(({ url }) => url === '/api/posts')?.params.get('tag')).toBe('c#');
    expect(text(page.querySelector('h1'))).toBe('Textos sobre c#');
    expect(text(page.querySelector('time'))).toBe('6 out. 2026');
    expect(text(page.querySelector('.count'))).toBe('2 comentários');
    expect(page.querySelector('nav a')?.getAttribute('href')).toBe('/tag/c%23?depois=cursor');
  });

  it('tentar de novo mostra que está carregando em vez de deixar o erro parado', async () => {
    replies['GET /api/posts'] = 500;
    const { harness, page } = await visit('/');
    expect(text(page.querySelector('[role=alert] p'))).toBe('Erro 500');
    replies['GET /api/posts'] = new Subject();
    button(page, 'Tentar de novo')?.click();
    harness.detectChanges();
    expect(page.querySelector('[role=alert]')).toBeNull();
    expect(page.querySelector('.loading')).not.toBeNull();
  });

  it('autor inexistente vira mensagem com saída, sem lista vazia', async () => {
    replies['GET /api/authors/ninguem'] = 404;
    replies['GET /api/posts'] = { items: [], nextCursor: null };
    const { page } = await visit('/autor/ninguem');
    expect(text(page.querySelector('[role=alert] p'))).toBe('Erro 404');
    expect(page.querySelector('.entries')).toBeNull();
  });

  it('meus textos lista rascunho e publicado com as ações certas', async () => {
    user = caio;
    const draft = { ...post, id: 'p2', slug: null, publishedAt: null, commentCount: 0 };
    replies['GET /api/me/posts'] = { items: [{ ...post, commentCount: 1 }, draft], nextCursor: null };
    const { page } = await visit('/meus-textos');
    const [published, unpublished] = page.querySelectorAll('.entry');
    const choices = (entry?: Element) => [...(entry?.querySelectorAll('.choices > *') ?? [])].map(text);
    expect(choices(published)).toEqual(['Editar', 'Ver publicado', 'Excluir']);
    expect(choices(unpublished)).toEqual(['Editar', 'Excluir']);
    expect(text(unpublished?.querySelector('.state'))).toBe('Rascunho');
  });
});
