import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'time[appDateStamp]',
  imports: [DatePipe],
  template: `<span class="day">{{ appDateStamp() | date: 'd' }}</span
    >&ngsp;<span class="month">{{ appDateStamp() | date: 'MMM y' }}</span>`,
  host: { '[attr.datetime]': 'appDateStamp()', class: 'date-stamp' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateStamp {
  readonly appDateStamp = input.required<string>();
}
