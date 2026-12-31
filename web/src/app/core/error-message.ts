import { HttpErrorResponse } from '@angular/common/http';

export function saveErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 401) {
    return 'Sua sessão acabou. Entre de novo em outra aba e volte aqui: o que você escreveu continua nesta página.';
  }
  return errorMessage(error);
}

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const message = (error.error as { message?: unknown } | null)?.message;
    if (typeof message === 'string') return message;
  }
  return 'Não deu para falar com o servidor. Confira sua conexão e tente de novo.';
}
