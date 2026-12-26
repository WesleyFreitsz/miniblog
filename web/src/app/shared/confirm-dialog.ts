import { ChangeDetectionStrategy, Component, type ElementRef, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog #dialog [attr.aria-label]="question()" (close)="dialog.returnValue === 'yes' && confirmed.emit()">
      <form method="dialog">
        <p class="question">{{ question() }}</p>
        <p>{{ consequence() }}</p>
        <div class="actions">
          <button class="button plain" value="no">Cancelar</button>
          <button class="button danger" value="yes">{{ action() }}</button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    dialog {
      box-sizing: border-box;
      width: min(100% - 2rem, 30rem);
      padding: var(--pauta) var(--pauta) calc(var(--pauta) / 2);
      overflow: visible;
      border: 0;
      border-radius: 2px 2px 5px 2px;
      background:
        linear-gradient(120deg, rgb(255 212 140 / 26%), transparent 55%), url('../../textures/paper.svg'),
        var(--paper);
      box-shadow:
        2px 3px 5px rgb(32 13 4 / 50%),
        18px 26px 50px rgb(32 13 4 / 50%);
      color: var(--text);
      font: 400 1rem / var(--pauta) var(--interface);
      rotate: -0.7deg;
    }
    dialog[open] {
      animation: settle 420ms var(--ease);
    }
    dialog::before {
      content: '';
      position: absolute;
      top: -14px;
      left: calc(50% - 48px);
      width: 96px;
      height: 28px;
      background: linear-gradient(#f3e9c9, #dfcfa2);
      clip-path: var(--torn);
      opacity: 0.9;
      rotate: 2deg;
    }
    dialog::backdrop {
      background: rgb(38 16 6 / 58%);
    }
    @keyframes settle {
      from {
        opacity: 0;
        transform: translateY(-18px) rotate(-2deg);
      }
    }
    .question {
      margin: 0 0 calc(var(--pauta) / 2);
      font: 600 1.5rem / var(--pauta) var(--reading);
      overflow-wrap: break-word;
    }
    dialog p:not(.question) {
      margin-bottom: calc(var(--pauta) / 2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly question = input.required<string>();
  readonly consequence = input.required<string>();
  readonly action = input.required<string>();
  readonly confirmed = output();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    const dialog = this.dialog().nativeElement;
    dialog.returnValue = '';
    dialog.showModal();
  }
}
