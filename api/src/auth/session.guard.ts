import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService, type User } from './auth.service.js';

const PUBLIC = 'public';
export const Public = () => SetMetadata(PUBLIC, true);

interface SessionRequest extends Request {
  user?: User;
}

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<SessionRequest>().user,
);

export function readSessionToken(request: Request): string | undefined {
  return /(?:^|;\s*)sid=([\w-]{43})(?:;|$)/.exec(request.headers.cookie ?? '')?.[1];
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = readSessionToken(request);
    if (token) request.user = await this.auth.findUserByToken(token);
    if (
      request.user ||
      this.reflector.getAllAndOverride<boolean>(PUBLIC, [context.getHandler(), context.getClass()])
    ) {
      return true;
    }
    throw new UnauthorizedException('Entre na sua conta para continuar.');
  }
}
