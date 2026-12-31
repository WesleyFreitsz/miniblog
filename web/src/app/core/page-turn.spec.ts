import { prepareTurn, turnDirection } from './page-turn';

describe('direção da folha', () => {
  it('abrir um texto ou o editor avança, e voltar ao índice volta', () => {
    expect(turnDirection('/', '/texto/um-texto')).toBe('forward');
    expect(turnDirection('/texto/um-texto', '/escrever/p1')).toBe('forward');
    expect(turnDirection('/texto/um-texto', '/tag/c%23')).toBe('back');
  });

  it('a contracapa fica no fim, depois do texto e do editor', () => {
    expect(turnDirection('/texto/um-texto', '/entrar?volta=%2Ftexto%2Fum-texto')).toBe('forward');
    expect(turnDirection('/entrar?volta=%2Ftexto%2Fum-texto', '/texto/um-texto')).toBe('back');
    expect(turnDirection('/entrar', '/criar-conta')).toBeNull();
  });

  it('não vira ao trocar o endereço da mesma página nem entre listas', () => {
    expect(turnDirection('/escrever', '/escrever/p1')).toBeNull();
    expect(turnDirection('/?depois=cursor', '/meus-textos')).toBeNull();
  });
});

describe('folha virando', () => {
  const main = document.createElement('main');
  main.innerHTML = '<div class="spread" style="padding: 10px"><h1>Índice</h1></div>';
  const allowMotion = (allowed: boolean) =>
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') ? !allowed : true }));

  afterEach(() => vi.unstubAllGlobals());

  it('sai da frente quando assenta, sem ficar no caminho de quem lê', () => {
    allowMotion(true);
    const animations: { onfinish?: () => void }[] = [];
    Element.prototype.animate = vi.fn(() => {
      const animation = {};
      animations.push(animation);
      return animation as Animation;
    });
    prepareTurn(main, '/', '/texto/um-texto')?.();
    const stage = document.querySelector<HTMLElement>('.turn');
    expect(stage?.inert).toBe(true);
    expect(stage?.querySelectorAll('.turn-strip')).toHaveLength(8);
    animations.at(-1)?.onfinish?.();
    expect(document.querySelector('.turn')).toBeNull();
  });

  it('não acontece para quem pediu menos movimento', () => {
    allowMotion(false);
    expect(prepareTurn(main, '/', '/texto/um-texto')).toBeUndefined();
  });
});
