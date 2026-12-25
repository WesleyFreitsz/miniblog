import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { Author, Page, PostSummary } from '../core/models';
import { DateStamp } from '../shared/date-stamp';
import { LoadError } from '../shared/load-error';
import { Byline } from './byline';

@Component({
  selector: 'app-post-list',
  imports: [Byline, DateStamp, LoadError, RouterLink],
  templateUrl: './post-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostList {
  readonly tag = input<string>();
  readonly handle = input<string>();
  readonly depois = input<string>();

  protected readonly author = httpResource<Author>(() => {
    const handle = this.handle();
    return handle ? `/api/authors/${encodeURIComponent(handle)}` : undefined;
  });

  protected readonly page = httpResource<Page<PostSummary>>(() => {
    const filters = { tag: this.tag(), author: this.handle(), cursor: this.depois() };
    const params = Object.entries(filters).flatMap(([name, value]) =>
      value ? [[name, value] as const] : [],
    );
    return { url: '/api/posts', params: Object.fromEntries(params) };
  });

  protected readonly heading = computed(() => {
    if (this.tag()) return `Textos sobre ${this.tag()}`;
    if (this.author.hasValue()) return `Textos de ${this.author.value().name}`;
    return this.handle() ? 'Textos do autor' : 'Programação do dia a dia, com comentários na margem';
  });

  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.heading()} | MiniBlog`));
  }
}
