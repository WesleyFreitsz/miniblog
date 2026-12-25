import { Body, Controller, Delete, Get, HttpCode, Ip, Post, Req, Res } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { config } from '../config.js';
import { type LoginInput, loginSchema, type RegisterInput, registerSchema } from './auth.schemas.js';
import { AuthService, SESSION_LIFETIME_MS, type SignedIn, type User } from './auth.service.js';
import { CurrentUser, Public, readSessionToken } from './session.guard.js';

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.production,
  path: '/',
};

@Public()
@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('session')
  current(@CurrentUser() user: User | undefined): { user: User | null } {
    return { user: user ?? null };
  }

  @Post('session')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema }) input: LoginInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: User }> {
    return this.start(response, await this.auth.login(input, ip));
  }

  @Post('users')
  async register(
    @Body({ schema: registerSchema }) input: RegisterInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ user: User }> {
    return this.start(response, await this.auth.register(input, ip));
  }

  @Delete('session')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const token = readSessionToken(request);
    if (token) await this.auth.logout(token);
    response.clearCookie('sid', cookieOptions);
  }

  private start(response: Response, { user, token }: SignedIn): { user: User } {
    response.cookie('sid', token, { ...cookieOptions, maxAge: SESSION_LIFETIME_MS });
    return { user };
  }
}
