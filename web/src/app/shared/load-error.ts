import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../core/error-message';

@Component({
  selector: 'app-load-error',
  imports: [RouterLink],
  template: `
    <div class="slip" data-pen="1" role="alert">
      <div class="slip-paper">
        <p>{{ message() }}</p>
        @if (missing()) {
          <a class="button" routerLink="/">Ver todos os textos</a>
        } @else {
          <button class="button" type="button" (click)="retry.emit()">Tentar de novo</button>
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoadError {
  readonly error = input.required<unknown>();
  readonly retry = output();

  protected readonly message = computed(() => errorMessage(this.error()));
  protected readonly missing = computed(() => {
    const error = this.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
}
