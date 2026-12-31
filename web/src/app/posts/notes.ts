import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  input,
  model,
  type OnDestroy,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import { Auth } from '../core/auth';
import { errorMessage, saveErrorMessage } from '../core/error-message';
import type { MarginComment } from '../core/models';
import { hash, penOf } from '../core/pen';
import { ConfirmDialog } from '../shared/confirm-dialog';

@Component({
  selector: 'app-notes',
  imports: [ConfirmDialog, DatePipe, RouterLink],
  templateUrl: './notes.html',
  styleUrl: './notes.css',
  host: { role: 'group', 'aria-label': 'Comentários do parágrafo' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Notes implements OnDestroy {
  readonly comments = input.required<MarginComment[]>();
  readonly blockId = input<string>();
  readonly inviting = input(false);
  readonly composing = model(false);
  readonly added = output<MarginComment>();
  readonly removed = output<string>();

  protected readonly user = inject(Auth).user;
  protected readonly currentUrl = inject(Router).url;
  protected readonly myPen = computed(() => penOf(this.user()?.handle ?? ''));
  protected readonly papers = computed(() =>
    this.comments().map((comment) => {
      const luck = hash(comment.id);
      return {
        comment,
        pen: penOf(comment.author.handle),
        tilt: `${((luck % 5) - 2) * 0.7}deg`,
        clipped: luck % 3 === 0,
      };
    }),
  );
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  private readonly http = inject(HttpClient);
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');
  protected readonly formOpen = computed(() => this.field() !== undefined);
  private readonly destroy$ = new Subject<void>();

  constructor() {
    effect(() => this.field()?.nativeElement.focus());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected send(event: Event, body: string): void {
    event.preventDefault();
    if (this.busy()) return;
    this.start();
    this.http
      .post<MarginComment>(`/api/blocks/${this.blockId()}/comments`, { body })
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (comment) => {
          this.added.emit(comment);
          this.composing.set(false);
        },
        error: (error: unknown) => this.error.set(saveErrorMessage(error)),
      });
  }

  protected remove(id: string): void {
    this.start();
    this.http
      .delete<void>(`/api/comments/${id}`)
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: () => this.removed.emit(id),
        error: (error: unknown) => this.error.set(errorMessage(error)),
      });
  }

  private start(): void {
    this.busy.set(true);
    this.error.set('');
  }
}
