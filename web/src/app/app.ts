import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  inject,
  type OnDestroy,
  type OnInit,
  signal,
  viewChild,
} from '@angular/core';
import {
  NavigationEnd,
  NavigationStart,
  ResolveEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, skip, Subject, takeUntil } from 'rxjs';
import { Auth } from './core/auth';
import { prepareTurn } from './core/page-turn';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  host: { '(window:focus)': 'auth.recheck()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements OnInit, OnDestroy {
  protected readonly auth = inject(Auth);
  protected readonly signOutFailed = signal(false);

  private readonly router = inject(Router);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly destroy$ = new Subject<void>();
  private turnPage: (() => void) | undefined;

  ngOnInit(): void {
    this.router.events.pipe(takeUntil(this.destroy$)).subscribe((event) => {
      if (event instanceof NavigationStart) this.turnPage = undefined;
      if (event instanceof ResolveEnd) {
        this.turnPage = prepareTurn(this.main().nativeElement, this.router.url, event.urlAfterRedirects);
      }
      if (event instanceof NavigationEnd) this.turnPage?.();
    });
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        skip(1),
        takeUntil(this.destroy$),
      )
      .subscribe(() => this.focusMain());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected focusMain(): void {
    this.main().nativeElement.focus({ preventScroll: true });
  }

  protected signOut(): void {
    this.signOutFailed.set(false);
    this.auth
      .signOut()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: () => this.signOutFailed.set(true),
      });
  }
}
