import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

const g = globalThis as { __redis?: Redis; __queues?: Record<string, Queue> };
export const redis = () => (g.__redis ??= new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: null }));
export const queue = (name: 'analysis' | 'webhooks' | 'maintenance') =>
  ((g.__queues ??= {})[name] ??= new Queue(name, { connection: redis() }));

export const counter = {
  async hit(key: string, ttl: number) {
    const n = await redis().incr(key);
    if (n === 1) await redis().expire(key, ttl);
    return n;
  },
};
