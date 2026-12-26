import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  imports: [RouterLink],
  template: `
    <div class="spread torn">
      <div class="page left">
        <h1>Esta página não existe</h1>
        <p>O endereço pode ter sido digitado errado, ou o texto saiu do ar.</p>
        <a class="button" routerLink="/">Ver todos os textos</a>
      </div>
      <div class="stub wide-only"></div>
    </div>
  `,
  styles: `
    @media (min-width: 900px) {
      .torn::after {
        background: linear-gradient(90deg, rgb(4 8 30 / 60%), transparent 160px), var(--cloth);
        box-shadow:
          inset 2px 0 6px rgb(4 8 30 / 60%),
          inset 0 0 0 1px rgb(255 255 255 / 12%);
      }
      .stub {
        width: 74px;
        min-height: calc(20 * var(--pauta));
        filter: drop-shadow(4px 3px 4px rgb(4 8 30 / 60%));
      }
      .stub::before {
        content: '';
        display: block;
        height: 100%;
        background:
          linear-gradient(90deg, rgb(50 30 44 / 58%), rgb(50 30 44 / 20%) 10px, transparent 34px),
          linear-gradient(var(--margin-line), var(--margin-line)) calc(var(--margin) - 1px) 0 / 2px 100%
            no-repeat,
          var(--rules) 0 calc(2 * var(--pauta)) / 100% calc(100% - 2 * var(--pauta)) no-repeat,
          url('../../textures/paper.svg'),
          var(--paper);
        clip-path: polygon(
          0 0,
          52px 0,
          46px 5%,
          58px 11%,
          44px 17%,
          50px 24%,
          36px 30%,
          48px 37%,
          41px 43%,
          60px 50%,
          52px 56%,
          66px 63%,
          47px 69%,
          55px 76%,
          38px 82%,
          51px 88%,
          43px 95%,
          57px 100%,
          0 100%
        );
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFound {}
