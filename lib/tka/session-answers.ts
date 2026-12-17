import { redis } from '@/lib/redis';
import { TKA_ANSWERS_KEY, TKA_SESSION_KEY, TKA_SESSION_TTL } from '@/lib/tka/redis-keys';

/**
 * Save one answer in its own hash field. Saves for different questions can then overlap
 * without overwriting each other, unlike rewriting the whole session JSON.
 */
export async function saveAnswer(sessionId: string, itemId: string, answer: unknown): Promise<void> {
  await redis
    .pipeline()
    // Wrapped, because Upstash would turn a bare "12" into a number when reading it back
    .hset(TKA_ANSWERS_KEY(sessionId), { [itemId]: { answer: answer ?? null } })
    .expire(TKA_ANSWERS_KEY(sessionId), TKA_SESSION_TTL)
    .expire(TKA_SESSION_KEY(sessionId), TKA_SESSION_TTL)
    .exec();
}

export async function loadAnswers(sessionId: string): Promise<Record<string, unknown>> {
  const saved = await redis.hgetall<Record<string, { answer: unknown }>>(TKA_ANSWERS_KEY(sessionId));
  return Object.fromEntries(Object.entries(saved ?? {}).map(([itemId, v]) => [itemId, v?.answer ?? null]));
}
