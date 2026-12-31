import { HttpClient, HttpErrorResponse, httpResource, type HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injector, Service } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { type CanActivateFn, Router } from '@angular/router';
import { catchError, filter, map, type Observable, take, tap, throwError } from 'rxjs';
import type { Author } from './models';

interface Session {
  user: Author | null;
}

export interface Credentials {
  email: string;
  password: string;
}

@Service()
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly session = httpResource<Session>(() => '/api/session');

  readonly user = computed(() => (this.session.hasValue() ? this.session.value().user : null));
  readonly ready = computed(() => this.session.status() !== 'loading');
  readonly ready$ = toObservable(this.ready).pipe(filter(Boolean), take(1));

  signIn(credentials: Credentials): Observable<Session> {
    return this.http
      .post<Session>('/api/session', credentials)
      .pipe(tap((session) => this.session.set(session)));
  }

  signUp(account: Credentials & { name: string }): Observable<Session> {
    return this.http.post<Session>('/api/users', account).pipe(tap((session) => this.session.set(session)));
  }

  signOut(): Observable<void> {
    return this.http.delete<void>('/api/session').pipe(tap(() => this.expire()));
  }

  recheck(): void {
    if (!this.user()) this.session.reload();
  }

  expire(): void {
    this.session.set({ user: null });
  }
}

export const signedIn: CanActivateFn = (_route, state) => {
  const auth = inject(Auth);
  const router = inject(Router);
  return auth.ready$.pipe(
    map(() =>
      auth.user() ? true : router.createUrlTree(['/entrar'], { queryParams: { volta: state.url } }),
    ),
  );
};

export const expireSession: HttpInterceptorFn = (request, next) => {
  const injector = inject(Injector);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) injector.get(Auth).expire();
      return throwError(() => error);
    }),
  );
};
