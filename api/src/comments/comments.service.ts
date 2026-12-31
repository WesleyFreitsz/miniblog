import { Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, eq, inArray, isNotNull, ne, or } from 'drizzle-orm';
import type { User } from '../auth/auth.service.js';
import { type Database, InjectDatabase, isForeignKeyViolation } from '../db/database.js';
import { blocks, comments, posts, users } from '../db/schema.js';

const QUOTE_LENGTH = 280;

export interface CommentView {
  id: string;
  blockId: string | null;
  quote: string;
  body: string;
  createdAt: Date;
  author: { name: string; handle: string };
  canDelete: boolean;
}

@Injectable()
export class CommentsService {
  constructor(@InjectDatabase() private readonly db: Database) {}

  async list(postId: string, viewerId: string | undefined, postAuthorId: string): Promise<CommentView[]> {
    const rows = await this.db
      .select({
        id: comments.id,
        blockId: comments.blockId,
        quote: comments.quote,
        body: comments.body,
        createdAt: comments.createdAt,
        authorId: comments.authorId,
        author: { name: users.name, handle: users.handle },
      })
      .from(comments)
      .innerJoin(users, eq(users.id, comments.authorId))
      .where(eq(comments.postId, postId))
      .orderBy(asc(comments.createdAt), asc(comments.id));
    return rows.map(({ authorId, ...comment }) => ({
      ...comment,
      canDelete: viewerId !== undefined && (viewerId === authorId || viewerId === postAuthorId),
    }));
  }

  async add(user: User, blockId: string, body: string): Promise<CommentView> {
    const missing = new NotFoundException('Este parágrafo mudou ou saiu do texto. Recarregue a página.');
    const [block] = await this.db
      .select({ postId: blocks.postId, text: blocks.text })
      .from(blocks)
      .innerJoin(posts, eq(posts.id, blocks.postId))
      .where(and(eq(blocks.id, blockId), ne(blocks.text, ''), isNotNull(posts.publishedAt)));
    if (!block) throw missing;
    const quote = block.text.length > QUOTE_LENGTH ? `${block.text.slice(0, QUOTE_LENGTH - 1)}…` : block.text;
    try {
      const [comment] = await this.db
        .insert(comments)
        .values({ postId: block.postId, blockId, authorId: user.id, quote, body })
        .returning({ id: comments.id, createdAt: comments.createdAt });
      if (!comment) throw missing;
      return {
        ...comment,
        blockId,
        quote,
        body,
        author: { name: user.name, handle: user.handle },
        canDelete: true,
      };
    } catch (error) {
      if (isForeignKeyViolation(error)) throw missing;
      throw error;
    }
  }

  async remove(user: User, id: string): Promise<void> {
    const ownPosts = this.db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, user.id));
    const removed = await this.db
      .delete(comments)
      .where(and(eq(comments.id, id), or(eq(comments.authorId, user.id), inArray(comments.postId, ownPosts))))
      .returning({ id: comments.id });
    if (removed.length === 0)
      throw new NotFoundException('Este comentário não existe ou não é seu para apagar.');
  }
}
