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
      padding: var(--pauta) var(--pauta) 0;
      border: 2px solid var(--text);
      border-radius: 2px;
      background: var(--paper);
      color: var(--text);
      font-size: 1rem;
    }
    dialog::backdrop {
      background: rgb(27 29 36 / 45%);
    }
    .question {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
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
