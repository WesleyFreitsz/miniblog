import { DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  type OnDestroy,
  signal,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { form, FormField, maxLength, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { debounceTime, finalize, Subject, takeUntil } from 'rxjs';
import { errorMessage } from '../core/error-message';
import type { PostSource } from '../core/models';
import { LoadError } from '../shared/load-error';

interface Draft {
  title: string;
  tags: string;
  body: string;
}

function toDraft(post: PostSource | undefined): Draft {
  return { title: post?.title ?? '', tags: post?.tags.join(', ') ?? '', body: post?.body ?? '' };
}

@Component({
  selector: 'app-editor',
  imports: [DatePipe, FormField, LoadError],
  templateUrl: './editor.html',
  styleUrl: './editor.css',
  host: { '(window:beforeunload)': 'warnBeforeUnload($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Editor implements OnDestroy {
  readonly id = input<string>();

  protected readonly source = httpResource<PostSource>(() => {
    const id = this.id();
    return id ? `/api/me/posts/${encodeURIComponent(id)}` : undefined;
  });
  private readonly loaded = computed(() => (this.source.hasValue() ? this.source.value() : undefined));

  protected readonly saved = linkedSignal(() => this.loaded());
  protected readonly published = computed(() => Boolean(this.saved()?.publishedAt));
  protected readonly draft = linkedSignal(() => toDraft(this.loaded()));
  private readonly savedDraft = linkedSignal(() => JSON.stringify(toDraft(this.loaded())));

  protected readonly fields = form(this.draft, (path) => {
    required(path.title);
    maxLength(path.title, 160);
    maxLength(path.body, 50_000);
  });

  private readonly previewBody = toSignal(
    toObservable(computed(() => this.draft().body)).pipe(debounceTime(400)),
    { initialValue: '' },
  );
  protected readonly preview = httpResource<{ html: string }>(() => {
    const body = this.previewBody();
    return { url: '/api/preview', method: 'POST', body: { body } };
  });
  protected readonly previewHtml = linkedSignal<string | undefined, string>({
    source: () => (this.preview.hasValue() ? this.preview.value().html : undefined),
    computation: (html, previous) => html ?? previous?.value ?? '',
  });

  protected readonly busy = signal(false);
  protected readonly failure = signal('');

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  canLeave(): boolean {
    return (
      !this.hasChanges() || confirm('Sair sem salvar? O que mudou desde o último salvamento vai se perder.')
    );
  }

  protected warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasChanges()) event.preventDefault();
  }

  protected save(event: SubmitEvent): void {
    event.preventDefault();
    if (this.busy()) return;
    const published = (event.submitter as HTMLButtonElement | null)?.value === 'published';
    const { title, body, tags } = this.draft();
    const input = { title, body, published, tags: tags.split(',').filter((tag) => tag.trim()) };
    const snapshot = JSON.stringify(this.draft());
    const id = this.saved()?.id;

    this.busy.set(true);
    this.failure.set('');
    (id
      ? this.http.put<PostSource>(`/api/me/posts/${id}`, input)
      : this.http.post<PostSource>('/api/me/posts', input)
    )
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (post) => {
          const firstPublication = published && !this.published();
          this.savedDraft.set(snapshot);
          this.saved.set(post);
          if (firstPublication) void this.router.navigate(['/texto', post.slug]);
          else if (!id) void this.router.navigate(['/escrever', post.id], { replaceUrl: true });
        },
        error: (error: unknown) => this.failure.set(this.describe(error)),
      });
  }

  private hasChanges(): boolean {
    return JSON.stringify(this.draft()) !== this.savedDraft();
  }

  private describe(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 401) {
      return 'Sua sessão acabou. Entre de novo em outra aba e volte aqui para salvar: o texto continua nesta página.';
    }
    return errorMessage(error);
  }
}
