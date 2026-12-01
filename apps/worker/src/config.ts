import type { LogLevel } from "@caa/logger";
import { logLevels } from "@caa/logger";
import { parseEncryptionKey } from "@caa/secrets";
import { z } from "zod";

const DEFAULT_COMPANY_CONCURRENCY = 2;
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
const DEFAULT_GEMINI_REQUESTS_PER_MINUTE = 10;
const ENCRYPTION_KEY_MESSAGE =
  "Must be a 32-byte key in base64. Create one with npm run secrets:generate-key";

function isEncryptionKey(value: string): boolean {
  try {
    parseEncryptionKey(value);
    return true;
  } catch {
    return false;
  }
}

const envSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }),
  REDIS_KEY_PREFIX: z.string().regex(/^[a-z][a-z0-9-]*$/),
  APP_ENCRYPTION_KEY: z.string().refine(isEncryptionKey, ENCRYPTION_KEY_MESSAGE),
  OVERPASS_URL: z.url({ protocol: /^https?$/ }).optional(),
  GEMINI_MODEL: z
    .string()
    .regex(/^gemini-[a-z0-9.-]+$/)
    .default(DEFAULT_GEMINI_MODEL),
  GEMINI_REQUESTS_PER_MINUTE: z.coerce
    .number()
    .int()
    .min(1)
    .max(60)
    .default(DEFAULT_GEMINI_REQUESTS_PER_MINUTE),
  COMPANY_CONCURRENCY: z.coerce.number().int().min(1).max(5).default(DEFAULT_COMPANY_CONCURRENCY),
  LOG_LEVEL: z.enum(logLevels).default("info"),
});

export interface WorkerConfig {
  databaseUrl: string;
  redisUrl: string;
  redisKeyPrefix: string;
  encryptionKey: Buffer;
  overpassUrl: string | null;
  geminiModel: string;
  geminiRequestsPerMinute: number;
  companyConcurrency: number;
  logLevel: LogLevel;
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

export function loadConfig(env: Record<string, string | undefined>): WorkerConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  const data = result.data;
  return {
    databaseUrl: data.DATABASE_URL,
    redisUrl: data.REDIS_URL,
    redisKeyPrefix: data.REDIS_KEY_PREFIX,
    encryptionKey: parseEncryptionKey(data.APP_ENCRYPTION_KEY),
    overpassUrl: data.OVERPASS_URL ?? null,
    geminiModel: data.GEMINI_MODEL,
    geminiRequestsPerMinute: data.GEMINI_REQUESTS_PER_MINUTE,
    companyConcurrency: data.COMPANY_CONCURRENCY,
    logLevel: data.LOG_LEVEL,
  };
}
