import { generateEncryptionKey } from "@caa/secrets";
import { describe, expect, it } from "vitest";
import { ConfigError, loadConfig } from "./config.ts";

const validEnv = {
  DATABASE_URL: "postgres://user:secret-password@localhost:55432/app",
  REDIS_URL: "redis://localhost:56379",
  REDIS_KEY_PREFIX: "caa",
  APP_ENCRYPTION_KEY: generateEncryptionKey(),
};

describe("loadConfig", () => {
  it("reads valid settings and applies defaults", () => {
    expect(loadConfig(validEnv)).toEqual({
      databaseUrl: validEnv.DATABASE_URL,
      redisUrl: validEnv.REDIS_URL,
      redisKeyPrefix: "caa",
      encryptionKey: Buffer.from(validEnv.APP_ENCRYPTION_KEY, "base64"),
      port: 4000,
      logLevel: "info",
    });
  });

  it("names the invalid variable without echoing secrets", () => {
    const load = () => loadConfig({ ...validEnv, DATABASE_URL: "mysql://user:secret-password@db" });

    expect(load).toThrow(ConfigError);
    expect(load).toThrow(/DATABASE_URL/);
    expect(load).not.toThrow(/secret-password/);
  });

  it("rejects a missing Redis prefix", () => {
    expect(() => loadConfig({ ...validEnv, REDIS_KEY_PREFIX: undefined })).toThrow(
      /REDIS_KEY_PREFIX/,
    );
  });

  it("requires a valid encryption key without echoing it", () => {
    const load = () => loadConfig({ ...validEnv, APP_ENCRYPTION_KEY: "dG9vLXNob3J0" });

    expect(load).toThrow(/APP_ENCRYPTION_KEY/);
    expect(load).not.toThrow(/dG9vLXNob3J0/);
  });
});
