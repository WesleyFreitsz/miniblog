const STRIPS = 8;
const BEND = 7;
const SAMPLES = 12;
const TIMING: KeyframeAnimationOptions = {
  duration: 950,
  easing: 'cubic-bezier(0.4, 0.1, 0.2, 1)',
  fill: 'both',
};

const PLACE_IN_NOTEBOOK: Record<string, number> = { texto: 1, escrever: 2, entrar: 3, 'criar-conta': 3 };
const placeOf = (url: string) => PLACE_IN_NOTEBOOK[url.split(/[/?]/)[1]] ?? 0;

export function turnDirection(from: string, to: string): 'forward' | 'back' | null {
  const step = placeOf(to) - placeOf(from);
  if (!step) return null;
  return step > 0 ? 'forward' : 'back';
}

export function prepareTurn(main: HTMLElement, from: string, to: string): (() => void) | undefined {
  const direction = turnDirection(from, to);
  const spread = main.querySelector<HTMLElement>('.spread');
  if (!direction || !spread || matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

  const { left, top, width, height } = spread.getBoundingClientRect();
  const rim = Number.parseFloat(getComputedStyle(spread).paddingLeft);
  const wide = matchMedia('(min-width: 900px)').matches;
  const old = spread.cloneNode(true) as HTMLElement;
  const pieces = spread.querySelectorAll('.block, .entry');
  old.querySelectorAll('.block, .entry').forEach((copy, index) => {
    if (pieces[index].getBoundingClientRect().top > window.innerHeight) copy.remove();
  });
  const scrolled = window.scrollY;

  return () => {
    const sheet = (width - 2 * rim) / (wide ? 2 : 1);
    const hinge = wide ? rim + sheet : rim;
    const pageTop = top + scrolled + rim;
    const pageHeight = Math.min(window.innerHeight - pageTop, height - 2 * rim - scrolled);
    const strip = sheet / STRIPS;
    const forward = direction === 'forward';

    const blank = element('spread');
    for (const page of [old, blank])
      Object.assign(page.style, { width: `${width}px`, height: `${height}px` });
    const face = (page: HTMLElement, x: number, className = 'turn-face') => {
      const box = element(className);
      const content = page.cloneNode(true) as HTMLElement;
      content.style.translate = `${-x}px ${-rim - scrolled}px`;
      box.append(content, element('turn-shade'));
      return box;
    };
    const place = (box: HTMLElement, x: number, boxWidth: number) =>
      Object.assign(box.style, { left: `${x}px`, width: `${boxWidth}px` });

    const stage = element('turn');
    stage.inert = true;
    stage.style.perspectiveOrigin = `${left + hinge}px 35%`;
    const [table, leaf] = [element('turn-table'), element('turn-leaf')];
    for (const layer of [table, leaf]) {
      Object.assign(layer.style, {
        top: `${pageTop}px`,
        left: `${left + hinge}px`,
        height: `${pageHeight}px`,
      });
    }
    stage.append(table, leaf);

    const covered = face(old, forward ? rim : hinge);
    place(covered, forward ? -sheet : 0, sheet);
    if (wide || !forward) table.append(covered);
    const shadeRight = element('turn-shade cast');
    place(shadeRight, 0, sheet);
    const shadeLeft = element('turn-shade cast left');
    place(shadeLeft, -sheet, sheet);
    table.append(shadeRight);
    if (wide) table.append(shadeLeft);

    const progress = Array.from({ length: SAMPLES + 1 }, (_, index) => index / SAMPLES);
    if (!forward) progress.reverse();
    const bend = (at: number) => -BEND * Math.sin(2 * Math.PI * at);
    const angle = (at: number, index: number) => -180 * at + index * bend(at);
    const animate = (target: Element, frame: (at: number) => Keyframe) =>
      target.animate(progress.map(frame), TIMING);

    let parent = leaf;
    for (let index = 0; index < STRIPS; index++) {
      const piece = element('turn-strip');
      place(piece, index ? strip : 0, strip);
      const front = face(forward ? old : blank, hinge + index * strip);
      const back = face(forward ? blank : old, hinge - (index + 1) * strip - 1, 'turn-face back');
      piece.append(front, back);
      parent.append(piece);
      parent = piece;
      animate(piece, (at) => ({ transform: `rotateY(${index ? bend(at) : -180 * at}deg)` }));
      animate(front.lastElementChild as Element, (at) => ({ opacity: shade(angle(at, index)) }));
      animate(back.lastElementChild as Element, (at) => ({ opacity: shade(angle(at, index) + 180) }));
    }
    animate(shadeRight, (at) => ({
      opacity: 0.55 * Math.sin(Math.PI * Math.min(1, at / 0.85)),
      transform: `scaleX(${1 - 0.6 * at})`,
    }));
    animate(shadeLeft, (at) => ({
      opacity: 0.45 * Math.sin(Math.PI * Math.max(0, (at - 0.4) / 0.6)),
      transform: `scaleX(${0.4 + 0.6 * at})`,
    }));

    document.querySelector('.turn')?.remove();
    document.body.append(stage);
    const landing = stage.animate({ opacity: [1, 0] }, { duration: 160, delay: 950, fill: 'forwards' });
    landing.onfinish = () => stage.remove();
  };
}

function element(className: string): HTMLElement {
  const box = document.createElement('div');
  box.className = className;
  return box;
}

function shade(degrees: number): number {
  const radians = (degrees * Math.PI) / 180;
  const light = 0.8 * Math.cos(radians) - 0.6 * Math.sin(radians);
  return Math.min(0.5, Math.max(0, (0.8 - light) * 0.5));
}
