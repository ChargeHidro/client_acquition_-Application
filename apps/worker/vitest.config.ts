import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig } from "vitest/config";

const rootEnvFile = new URL("../../.env", import.meta.url);

export default defineConfig({
  test: {
    env: existsSync(rootEnvFile) ? parseEnv(readFileSync(rootEnvFile, "utf8")) : {},
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
