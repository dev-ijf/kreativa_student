import { Redis } from '@upstash/redis';

let redisInstance: Redis | null = null;

function getRedis(): Redis {
  if (!redisInstance) {
    const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
    if (!url || !token) {
      return new Proxy({} as Redis, {
        get() {
          return () => Promise.resolve(null);
        }
      });
    }
    redisInstance = new Redis({ url, token });
  }
  return redisInstance;
}

export const redis = new Proxy({} as Redis, {
  get(target, prop, receiver) {
    const instance = getRedis();
    return Reflect.get(instance, prop, receiver);
  }
});
