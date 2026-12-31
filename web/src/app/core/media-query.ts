import type { Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { fromEvent, map } from 'rxjs';

export function mediaQuery(query: string): Signal<boolean> {
  const list = matchMedia(query);
  const changes = fromEvent<MediaQueryListEvent>(list, 'change').pipe(map((event) => event.matches));
  return toSignal(changes, { initialValue: list.matches });
}
