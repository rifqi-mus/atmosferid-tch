import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

const url = process.env.REDIS_URL;
if (!url) throw new Error('REDIS_URL is required');
export const redis = new Redis(url, { maxRetriesPerRequest: null, enableReadyCheck: true });
export const generationQueue = new Queue('demo-generation', { connection: redis, defaultJobOptions: { attempts: 4, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: 500, removeOnFail: 1000 } });
