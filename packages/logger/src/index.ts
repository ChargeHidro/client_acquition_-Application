import { pino } from "pino";
import type { Logger } from "pino";

export type { Logger };

export const logLevels = ["fatal", "error", "warn", "info", "debug", "trace", "silent"] as const;

export type LogLevel = (typeof logLevels)[number];

export type LogOutput = "stdout" | "stderr";

const STDOUT_FILE_DESCRIPTOR = 1;
const STDERR_FILE_DESCRIPTOR = 2;

const REDACTED_PATHS = [
  "password",
  "*.password",
  "apiKey",
  "*.apiKey",
  "key",
  "*.key",
  "authorization",
  "*.authorization",
  "databaseUrl",
  "*.databaseUrl",
];

export function createLogger(
  name: string,
  level: LogLevel = "info",
  output: LogOutput = "stdout",
): Logger {
  const destination = output === "stderr" ? STDERR_FILE_DESCRIPTOR : STDOUT_FILE_DESCRIPTOR;
  return pino(
    { name, level, redact: { paths: REDACTED_PATHS, censor: "[redacted]" } },
    pino.destination(destination),
  );
}
