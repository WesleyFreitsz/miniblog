import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="body">
      <h1>Esta página não existe</h1>
      <p>O endereço pode ter sido digitado errado, ou o texto saiu do ar.</p>
      <a class="button" routerLink="/">Ver todos os textos</a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {}
