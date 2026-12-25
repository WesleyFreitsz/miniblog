import { ChangeDetectionStrategy, Component, inject, input, type OnDestroy, signal } from '@angular/core';
import { email, form, FormField, maxLength, minLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';
import { Auth } from '../core/auth';
import { errorMessage } from '../core/error-message';

@Component({
  selector: 'app-account',
  imports: [FormField, RouterLink],
  templateUrl: './account.html',
  styles: `
    form {
      max-width: 25rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account implements OnDestroy {
  readonly creating = input<boolean>();
  readonly volta = input<string>();

  protected readonly account = signal({ name: '', email: '', password: '' });
  protected readonly fields = form(this.account, (path) => {
    const creating = () => Boolean(this.creating());
    required(path.name, { when: creating });
    maxLength(path.name, 60);
    required(path.email);
    email(path.email);
    required(path.password);
    minLength(path.password, () => (creating() ? 10 : undefined));
    maxLength(path.password, 200);
  });
  protected readonly busy = signal(false);
  protected readonly failure = signal('');

  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  protected send(event: Event): void {
    event.preventDefault();
    if (this.busy()) return;
    const { name, email, password } = this.account();
    this.busy.set(true);
    this.failure.set('');
    (this.creating() ? this.auth.signUp({ name, email, password }) : this.auth.signIn({ email, password }))
      .pipe(
        finalize(() => this.busy.set(false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl(this.volta() ?? '/', { replaceUrl: true }),
        error: (error: unknown) => this.failure.set(errorMessage(error)),
      });
  }
}
