import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { and, arrayContains, asc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm';
import type { User } from '../auth/auth.service.js';
import { type CommentView, CommentsService } from '../comments/comments.service.js';
import { afterCursor, newestFirst, type Page, PAGE_SIZE, toPage } from '../common/cursor.js';
import { slugCandidates } from '../common/slug.js';
import { type Database, InjectDatabase, isUniqueViolation } from '../db/database.js';
import { blocks, comments, posts, users } from '../db/schema.js';
import { matchParagraphs } from './anchors.js';
import { renderBlocks } from './markdown.js';
import type { ListQuery, PostInput } from './posts.schemas.js';

const MAX_BLOCKS = 500;

interface Author {
  name: string;
  handle: string;
}

export interface PostSummary {
  id: string;
  slug: string | null;
  title: string;
  tags: string[];
  publishedAt: Date | null;
  updatedAt: Date;
  author: Author;
  commentCount: number;
}

export interface PostSource {
  id: string;
  slug: string | null;
  title: string;
  body: string;
  tags: string[];
  publishedAt: Date | null;
  updatedAt: Date;
}

export interface PostView extends Omit<PostSummary, 'commentCount'> {
  blocks: { id: string; html: string; commentable: boolean }[];
  comments: CommentView[];
}

const summaryColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  tags: posts.tags,
  publishedAt: posts.publishedAt,
  updatedAt: posts.updatedAt,
  author: { name: users.name, handle: users.handle },
};

const sourceColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  body: posts.body,
  tags: posts.tags,
  publishedAt: posts.publishedAt,
  updatedAt: posts.updatedAt,
};

@Injectable()
export class PostsService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly comments: CommentsService,
  ) {}

  async listPublished({ cursor, tag, author }: ListQuery): Promise<Page<PostSummary>> {
    const rows = await this.selectSummaries()
      .where(
        and(
          isNotNull(posts.publishedAt),
          tag ? arrayContains(posts.tags, [tag]) : undefined,
          author ? eq(users.handle, author) : undefined,
          afterCursor(posts.publishedAt, posts.id, cursor),
        ),
      )
      .orderBy(...newestFirst(posts.publishedAt, posts.id))
      .limit(PAGE_SIZE + 1);
    return toPage(rows, (row) => row.publishedAt ?? row.updatedAt);
  }

  async listOwn(user: User, cursor: string | undefined): Promise<Page<PostSummary>> {
    const rows = await this.selectSummaries()
      .where(and(eq(posts.authorId, user.id), afterCursor(posts.updatedAt, posts.id, cursor)))
      .orderBy(...newestFirst(posts.updatedAt, posts.id))
      .limit(PAGE_SIZE + 1);
    return toPage(rows, (row) => row.updatedAt);
  }

  async findAuthor(handle: string): Promise<Author> {
    const [author] = await this.db
      .select({ name: users.name, handle: users.handle })
      .from(users)
      .where(eq(users.handle, handle));
    if (!author) throw new NotFoundException('Autor não encontrado.');
    return author;
  }

  async read(slug: string, viewer: User | undefined): Promise<PostView> {
    const [post] = await this.db
      .select({ ...summaryColumns, authorId: posts.authorId })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId))
      .where(
        and(
          eq(posts.slug, slug),
          or(isNotNull(posts.publishedAt), viewer ? eq(posts.authorId, viewer.id) : undefined),
        ),
      );
    if (!post) throw new NotFoundException('Texto não encontrado.');
    const { authorId, ...view } = post;
    const rows = await this.db
      .select({ id: blocks.id, html: blocks.html, text: blocks.text })
      .from(blocks)
      .where(eq(blocks.postId, post.id))
      .orderBy(asc(blocks.position));
    return {
      ...view,
      blocks: rows.map(({ id, html, text }) => ({ id, html, commentable: text !== '' })),
      comments: await this.comments.list(post.id, viewer?.id, authorId),
    };
  }

  async readSource(user: User, id: string): Promise<PostSource> {
    const [post] = await this.db
      .select(sourceColumns)
      .from(posts)
      .where(and(eq(posts.id, id), eq(posts.authorId, user.id)));
    if (!post) throw new NotFoundException('Texto não encontrado.');
    return post;
  }

  create(user: User, input: PostInput): Promise<PostSource> {
    return this.save(user, undefined, input);
  }

  update(user: User, id: string, input: PostInput): Promise<PostSource> {
    return this.save(user, id, input);
  }

  async remove(user: User, id: string): Promise<void> {
    const removed = await this.db
      .delete(posts)
      .where(and(eq(posts.id, id), eq(posts.authorId, user.id)))
      .returning({ id: posts.id });
    if (removed.length === 0) throw new NotFoundException('Texto não encontrado.');
  }

  private selectSummaries() {
    return this.db
      .select({ ...summaryColumns, commentCount: this.db.$count(comments, eq(comments.postId, posts.id)) })
      .from(posts)
      .innerJoin(users, eq(users.id, posts.authorId));
  }

  private save(user: User, id: string | undefined, input: PostInput): Promise<PostSource> {
    const rendered = renderBlocks(input.body);
    if (rendered.length > MAX_BLOCKS) {
      throw new BadRequestException(`O texto passou de ${MAX_BLOCKS} parágrafos.`);
    }
    const { published, ...content } = input;
    const now = new Date();

    return this.db.transaction(async (tx) => {
      const values = { ...content, updatedAt: now };
      const [saved] = id
        ? await tx
            .update(posts)
            .set({
              ...values,
              publishedAt: published ? sql`coalesce(${posts.publishedAt}, ${now.toISOString()})` : null,
            })
            .where(and(eq(posts.id, id), eq(posts.authorId, user.id)))
            .returning(sourceColumns)
        : await tx
            .insert(posts)
            .values({ ...values, authorId: user.id, publishedAt: published ? now : null })
            .returning(sourceColumns);
      if (!saved) throw new NotFoundException('Texto não encontrado.');
      await this.syncBlocks(tx, saved.id, rendered);
      const slug = saved.slug ?? (published ? await this.claimSlug(tx, saved.id, saved.title) : null);
      return { ...saved, slug };
    });
  }

  private async syncBlocks(
    tx: Database,
    postId: string,
    rendered: { html: string; text: string }[],
  ): Promise<void> {
    const current = await tx
      .select({ id: blocks.id, text: blocks.text })
      .from(blocks)
      .where(eq(blocks.postId, postId))
      .orderBy(asc(blocks.position));
    const matches = matchParagraphs(
      current.map(({ text }) => text),
      rendered.map(({ text }) => text),
    );
    const next = rendered.map((block, position) => {
      const match = matches[position];
      const id = (match === undefined ? undefined : current[match]?.id) ?? randomUUID();
      return { ...block, id, postId, position };
    });
    const kept = new Set(next.map(({ id }) => id));
    const gone = current.filter(({ id }) => !kept.has(id)).map(({ id }) => id);
    if (gone.length > 0) await tx.delete(blocks).where(inArray(blocks.id, gone));
    if (next.length > 0) {
      await tx
        .insert(blocks)
        .values(next)
        .onConflictDoUpdate({
          target: blocks.id,
          set: { position: sql`excluded.position`, html: sql`excluded.html`, text: sql`excluded.text` },
        });
    }
  }

  private async claimSlug(tx: Database, id: string, title: string): Promise<string> {
    for (const slug of slugCandidates(title, 'texto')) {
      try {
        await tx.transaction((savepoint) => savepoint.update(posts).set({ slug }).where(eq(posts.id, id)));
        return slug;
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
      }
    }
    throw new Error('unreachable');
  }
}
