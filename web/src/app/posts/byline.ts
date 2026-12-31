import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Author } from '../core/models';

@Component({
  selector: 'app-byline',
  imports: [RouterLink],
  // prettier-ignore
  template: `Por <a [routerLink]="['/autor', author().handle]">{{ author().name }}</a>
    @for (tag of tags(); track tag) {{{ $first ? ' sobre ' : $last ? ' e ' : ', ' }}<a [routerLink]="['/tag', tag]">{{ tag }}</a>}`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Byline {
  readonly author = input.required<Author>();
  readonly tags = input.required<string[]>();
}
