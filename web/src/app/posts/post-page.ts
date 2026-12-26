import { NgTemplateOutlet } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { mediaQuery } from '../core/media-query';
import type { MarginComment, Post } from '../core/models';
import { DateStamp } from '../shared/date-stamp';
import { LoadError } from '../shared/load-error';
import { Byline } from './byline';
import { Notes } from './notes';

interface Paragraph {
  id: string;
  html: string;
  commentable: boolean;
  comments: MarginComment[];
  mark: string;
  label: string;
}

@Component({
  selector: 'app-post-page',
  imports: [Byline, DateStamp, LoadError, NgTemplateOutlet, Notes, RouterLink],
  templateUrl: './post-page.html',
  styleUrl: './post-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostPage {
  readonly slug = input.required<string>();

  protected readonly wide = mediaQuery('(min-width: 900px)');
  protected readonly post = httpResource<Post>(() => `/api/posts/${encodeURIComponent(this.slug())}`);
  protected readonly openId = linkedSignal<string, string | null>({
    source: this.slug,
    computation: () => null,
  });

  protected readonly paragraphs = computed<Paragraph[]>(() => {
    if (!this.post.hasValue()) return [];
    const { blocks, comments } = this.post.value();
    const byBlock = Map.groupBy(comments, (comment) => comment.blockId);
    return blocks.map((block) => {
      const own = byBlock.get(block.id) ?? [];
      const counting = !this.wide() && own.length > 0;
      const total = own.length === 1 ? '1 comentário' : `${own.length} comentários`;
      return {
        ...block,
        comments: own,
        mark: counting ? String(own.length) : '+',
        label: counting ? `Ver ${total} deste parágrafo` : 'Comentar este parágrafo',
      };
    });
  });

  protected readonly marginStartsEmpty = computed(() => {
    const first = this.paragraphs().at(0);
    return this.wide() && first !== undefined && !first.comments.length && this.openId() !== first.id;
  });

  protected readonly orphans = computed(() => {
    if (!this.post.hasValue()) return [];
    const lost = this.post.value().comments.filter((comment) => comment.blockId === null);
    return [...Map.groupBy(lost, (comment) => comment.quote)].map(([quote, comments]) => ({
      quote,
      comments,
    }));
  });

  private readonly user = inject(Auth).user;
  protected readonly isOwner = computed(
    () => this.post.hasValue() && this.post.value().author.handle === this.user()?.handle,
  );

  constructor() {
    const title = inject(Title);
    effect(() => {
      if (this.post.hasValue()) title.setTitle(`${this.post.value().title} | MiniBlog`);
    });
  }

  protected toggle(id: string): void {
    this.openId.update((open) => (open === id ? null : id));
  }

  protected stopComposing(id: string): void {
    const hasComments = this.paragraphs().some(
      (paragraph) => paragraph.id === id && paragraph.comments.length > 0,
    );
    if (this.wide() || !hasComments) this.openId.set(null);
    document.getElementById(`mark-${id}`)?.focus();
  }

  protected focusFirstNote(): void {
    document.querySelector<HTMLElement>('.note')?.focus();
  }

  protected addComment(comment: MarginComment): void {
    this.post.update((post) => post && { ...post, comments: [...post.comments, comment] });
  }

  protected removeComment(id: string): void {
    this.post.update(
      (post) => post && { ...post, comments: post.comments.filter((comment) => comment.id !== id) },
    );
  }
}
