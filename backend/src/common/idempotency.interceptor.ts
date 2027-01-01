/**
 * Runs each queued write once, however often the phone sends it.
 *
 * The first request stores its key, and its answer once it succeeds. A replay
 * gets that same answer; a failed write gives its key back, so a retry really
 * runs. Load-bearing: never answer a replay with less than the original answer.
 * A replayed "start workout" without its id made the phone drop every set after it.
 */
import {
  CallHandler,
  ConflictException,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { Observable, defer, from, lastValueFrom, of } from 'rxjs';
import { IdempotencyKey } from './idempotency.entity';

const HEADER = 'x-idempotency-key';
/** Long enough to cover a phone that spent the weekend in a drawer. */
const TTL_DAYS = 30;

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private swept = 0;
  /** Keys being written right now. In memory is enough: one process serves the app. */
  private running = new Set<string>();

  constructor(
    @InjectRepository(IdempotencyKey) private keys: Repository<IdempotencyKey>,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const req = context.switchToHttp().getRequest();
    const key = String(req.headers?.[HEADER] ?? '').slice(0, 64);
    const userId = req.user?.id;

    // Reads and unauthenticated calls are not replays worth guarding.
    if (!key || !userId || req.method === 'GET') return next.handle();

    const slot = `${userId}:${key}`;
    // A second try while the first is still running (two tabs, or a timeout on a
    // slow line) must not be told "done": the first may yet fail. The phone keeps it and asks again.
    if (this.running.has(slot)) {
      throw new ConflictException({ statusCode: 409, code: 'in_progress', message: 'Still saving that. Trying again in a moment.' });
    }
    this.running.add(slot);
    try {
      const done = await this.keys.findOneBy({ userId, key });
      if (done) {
        this.running.delete(slot);
        // No stored answer: a row from before v3, or the server stopped mid-write.
        return of(done.response ? JSON.parse(done.response) : { ok: true, duplicate: true });
      }
      await this.keys.save(this.keys.create({ userId, key }));
    } catch (err) {
      this.running.delete(slot);
      throw err;
    }

    void this.sweep();
    return defer(() => from(this.run(next, userId, key).finally(() => this.running.delete(slot))));
  }

  /** Run the write, then keep its answer. A failure gives the key back. */
  private async run(next: CallHandler, userId: number, key: string) {
    let body: unknown;
    try {
      body = await lastValueFrom(next.handle(), { defaultValue: undefined });
    } catch (err) {
      await this.keys.delete({ userId, key }).catch(() => undefined);
      throw err;
    }
    // The write itself worked, so failing to note its answer must not turn it into an error.
    const response = JSON.stringify(body ?? { ok: true });
    await this.keys.update({ userId, key }, { response }).catch(() => undefined);
    return body;
  }

  /**
   * ponytail: swept lazily, at most once an hour, rather than by a cron. The
   * table is tiny and nothing reads an expired row; a scheduled job for this
   * would be a moving part with no user-visible job.
   */
  private async sweep() {
    if (Date.now() - this.swept < 3_600_000) return;
    this.swept = Date.now();
    await this.keys
      .delete({ createdAt: LessThan(new Date(Date.now() - TTL_DAYS * 86_400_000)) })
      .catch(() => undefined);
  }
}
