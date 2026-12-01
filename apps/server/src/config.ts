import type { LogLevel } from "@caa/logger";
import { logLevels } from "@caa/logger";
import { parseEncryptionKey } from "@caa/secrets";
import { z } from "zod";

const DEFAULT_PORT = 4000;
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
  PORT: z.coerce.number().int().min(1).max(65_535).default(DEFAULT_PORT),
  LOG_LEVEL: z.enum(logLevels).default("info"),
});

export interface ServerConfig {
  databaseUrl: string;
  redisUrl: string;
  redisKeyPrefix: string;
  encryptionKey: Buffer;
  port: number;
  logLevel: LogLevel;
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

export function loadConfig(env: Record<string, string | undefined>): ServerConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new ConfigError(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  const { DATABASE_URL, REDIS_URL, REDIS_KEY_PREFIX, APP_ENCRYPTION_KEY, PORT, LOG_LEVEL } =
    result.data;
  return {
    databaseUrl: DATABASE_URL,
    redisUrl: REDIS_URL,
    redisKeyPrefix: REDIS_KEY_PREFIX,
    encryptionKey: parseEncryptionKey(APP_ENCRYPTION_KEY),
    port: PORT,
    logLevel: LOG_LEVEL,
  };
}
