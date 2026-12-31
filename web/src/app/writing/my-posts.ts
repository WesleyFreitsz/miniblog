import { HttpClient, httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, input, type OnDestroy, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { errorMessage } from '../core/error-message';
import type { Page, PostSummary } from '../core/models';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { DateStamp } from '../shared/date-stamp';
import { LoadError } from '../shared/load-error';

@Component({
  selector: 'app-my-posts',
  imports: [ConfirmDialog, DateStamp, LoadError, RouterLink],
  templateUrl: './my-posts.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyPosts implements OnDestroy {
  readonly depois = input<string>();

  protected readonly page = httpResource<Page<PostSummary>>(() => {
    const cursor = this.depois();
    return { url: '/api/me/posts', params: cursor ? { cursor } : undefined };
  });
  protected readonly failure = signal('');

  private readonly http = inject(HttpClient);
  private readonly destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected remove(id: string): void {
    this.failure.set('');
    this.http
      .delete<void>(`/api/me/posts/${id}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => this.page.reload(),
        error: (error: unknown) => this.failure.set(errorMessage(error)),
      });
  }
}
