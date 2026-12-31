import { createHash } from 'node:crypto';
import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { type Database, InjectDatabase } from '../db/database.js';
import { loginAttempts } from '../db/schema.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_ADDRESS = 30;
const MAX_PER_ACCOUNT = 5;

@Injectable()
export class LoginLimiter {
  constructor(@InjectDatabase() private readonly db: Database) {}

  async consumeAddress(ip: string): Promise<void> {
    await this.consume(ip, MAX_PER_ADDRESS);
  }

  async consumeAccount(ip: string, email: string): Promise<void> {
    await this.consume(`${ip}|${email}`, MAX_PER_ACCOUNT);
  }

  async releaseAccount(ip: string, email: string): Promise<void> {
    await this.db.delete(loginAttempts).where(eq(loginAttempts.key, this.hash(`${ip}|${email}`)));
  }

  private async consume(key: string, limit: number): Promise<void> {
    const now = new Date();
    const resetAt = new Date(now.getTime() + WINDOW_MS);
    const expired = sql`${loginAttempts.resetAt} <= ${now.toISOString()}::timestamptz`;
    const [attempt] = await this.db
      .insert(loginAttempts)
      .values({ key: this.hash(key), count: 1, resetAt })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          count: sql`case when ${expired} then 1 else ${loginAttempts.count} + 1 end`,
          resetAt: sql`case when ${expired} then excluded.reset_at else ${loginAttempts.resetAt} end`,
        },
      })
      .returning({ count: loginAttempts.count });
    if (attempt && attempt.count > limit) {
      throw new HttpException(
        'Muitas tentativas. Espere 15 minutos e tente de novo.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private hash(key: string): string {
    return createHash('sha256').update(key).digest('hex');
  }
}
