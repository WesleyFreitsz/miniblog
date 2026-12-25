import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import type { User } from '../auth/auth.service.js';
import { CurrentUser, Public } from '../auth/session.guard.js';
import { cursorSchema, type Page } from '../common/cursor.js';
import { renderBlocks } from './markdown.js';
import { type ListQuery, listSchema, markdownSchema, type PostInput, postSchema } from './posts.schemas.js';
import { type PostSource, PostsService, type PostSummary, type PostView } from './posts.service.js';

const idSchema = z.uuid('Endereço inválido.');

@Controller()
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Public()
  @Get('posts')
  list(@Query({ schema: listSchema }) query: ListQuery): Promise<Page<PostSummary>> {
    return this.posts.listPublished(query);
  }

  @Public()
  @Get('posts/:slug')
  read(@Param('slug') slug: string, @CurrentUser() viewer: User | undefined): Promise<PostView> {
    return this.posts.read(slug, viewer);
  }

  @Public()
  @Get('authors/:handle')
  author(@Param('handle') handle: string): Promise<{ name: string; handle: string }> {
    return this.posts.findAuthor(handle);
  }

  @Get('me/posts')
  listOwn(
    @CurrentUser() user: User,
    @Query('cursor', { schema: cursorSchema }) cursor: string | undefined,
  ): Promise<Page<PostSummary>> {
    return this.posts.listOwn(user, cursor);
  }

  @Get('me/posts/:id')
  readSource(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string): Promise<PostSource> {
    return this.posts.readSource(user, id);
  }

  @Post('me/posts')
  create(@CurrentUser() user: User, @Body({ schema: postSchema }) input: PostInput): Promise<PostSource> {
    return this.posts.create(user, input);
  }

  @Put('me/posts/:id')
  update(
    @CurrentUser() user: User,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: postSchema }) input: PostInput,
  ): Promise<PostSource> {
    return this.posts.update(user, id, input);
  }

  @Delete('me/posts/:id')
  @HttpCode(204)
  remove(@CurrentUser() user: User, @Param('id', { schema: idSchema }) id: string): Promise<void> {
    return this.posts.remove(user, id);
  }

  @Post('preview')
  @HttpCode(200)
  preview(@Body('body', { schema: markdownSchema }) body: string): { html: string } {
    return {
      html: renderBlocks(body)
        .map(({ html }) => html)
        .join('\n'),
    };
  }
}
