import { randomBytes } from 'node:crypto';

const env = process.env;

export function loadConfig() {
  if (env.REDIS_URL && !env.JWT_SECRET) {
    throw new Error('JWT_SECRET is required when running several instances');
  }
  return {
    port: Number(env.PORT || 4000),
    jwtSecret: env.JWT_SECRET || randomBytes(32).toString('hex'),
    adminEmail: env.ADMIN_EMAIL || '',
    adminPassword: env.ADMIN_PASSWORD || '',
    databaseUrl: env.DATABASE_URL || '',
    redisUrl: env.REDIS_URL || '',
    llmApiKey: env.LLM_API_KEY || '',
    llmBaseUrl: env.LLM_BASE_URL || 'https://api.groq.com/openai/v1',
    llmModel: env.LLM_MODEL || 'openai/gpt-oss-20b',
    commentaryPerMinute: Number(env.COMMENTARY_PER_MINUTE || 20),
    ballIntervalMs: Math.min(Number(env.BALL_INTERVAL_MS || 2500), 3000),
  };
}
export type Config = ReturnType<typeof loadConfig>;
