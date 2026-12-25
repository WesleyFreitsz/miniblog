import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.service.js';
import { CurrentUser } from '../auth/session.guard.js';
import { CommentsService, type CommentView } from './comments.service.js';

const idSchema = z.uuid('Endereço inválido.');
const bodySchema = z
  .string('Escreva o comentário.')
  .trim()
  .min(1, 'Escreva o comentário.')
  .max(1000, 'O comentário passou de mil caracteres.');

@Controller()
export class CommentsController {
  constructor(private readonly comments: CommentsService) {}

  @Post('blocks/:blockId/comments')
  add(
    @CurrentUser() user: User,
    @Param('blockId', { schema: idSchema }) blockId: string,
    @Body('body', { schema: bodySchema }) body: string,
  ): Promise<CommentView> {
    return this.comments.add(user, blockId, body);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.comments.remove(user, id);
  }
}
