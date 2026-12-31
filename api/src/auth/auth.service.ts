import { createHash, randomBytes } from 'node:crypto';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { and, eq, gt, lt } from 'drizzle-orm';
import { slugCandidates } from '../common/slug.js';
import { type Database, InjectDatabase, isUniqueViolation } from '../db/database.js';
import { loginAttempts, sessions, users } from '../db/schema.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';
import { LoginLimiter } from './login-limiter.js';
import { hashPassword, verifyPassword } from './password.js';

export const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export interface User {
  id: string;
  name: string;
  handle: string;
}

export interface SignedIn {
  user: User;
  token: string;
}

const userColumns = { id: users.id, name: users.name, handle: users.handle };

@Injectable()
export class AuthService {
  constructor(
    @InjectDatabase() private readonly db: Database,
    private readonly limiter: LoginLimiter,
  ) {}

  async register(input: RegisterInput, ip: string): Promise<SignedIn> {
    await this.limiter.consumeAddress(ip);
    return this.openSession(await this.createUser(input));
  }

  async createUser({ name, email, password }: RegisterInput): Promise<User> {
    const passwordHash = await hashPassword(password);
    for (const handle of slugCandidates(name, 'autor')) {
      try {
        const [user] = await this.db
          .insert(users)
          .values({ name, email, passwordHash, handle })
          .onConflictDoNothing({ target: users.handle })
          .returning(userColumns);
        if (user) return user;
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictException('Já existe uma conta com esse e-mail.');
        throw error;
      }
    }
    throw new Error('unreachable');
  }

  async login({ email, password }: LoginInput, ip: string): Promise<SignedIn> {
    await this.limiter.consumeAddress(ip);
    await this.limiter.consumeAccount(ip, email);
    const [found] = await this.db
      .select({ ...userColumns, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.email, email));
    const valid = await verifyPassword(password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('E-mail ou senha incorretos.');
    await this.limiter.releaseAccount(ip, email);
    await this.deleteExpired();
    return this.openSession({ id: found.id, name: found.name, handle: found.handle });
  }

  async findUserByToken(token: string): Promise<User | undefined> {
    const [user] = await this.db
      .select(userColumns)
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
    return user;
  }

  async logout(token: string): Promise<void> {
    await this.db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }

  private async openSession(user: User): Promise<SignedIn> {
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await this.db.insert(sessions).values({ tokenHash: hashToken(token), userId: user.id, expiresAt });
    return { user, token };
  }

  private async deleteExpired(): Promise<void> {
    const now = new Date();
    await this.db.delete(sessions).where(lt(sessions.expiresAt, now));
    await this.db.delete(loginAttempts).where(lt(loginAttempts.resetAt, now));
  }
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
