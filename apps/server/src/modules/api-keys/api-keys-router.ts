import type { Database } from "@caa/db";
import { deleteApiKey, listApiKeyStatuses, saveApiKey } from "@caa/secrets";
import type { ApiKeyStatus, Provider } from "@caa/shared";
import { apiKeyInputSchema, providerSchema } from "@caa/shared";
import { Router } from "express";
import type { Kysely } from "kysely";
import { NotFoundError } from "../../http/http-errors.ts";

interface ApiKeysRouterOptions {
  db: Kysely<Database>;
  encryptionKey: Buffer;
}

function parseProvider(value: string): Provider {
  const result = providerSchema.safeParse(value);
  if (!result.success) throw new NotFoundError(`Unknown provider ${value}`);
  return result.data;
}

async function statusOf(db: Kysely<Database>, provider: Provider): Promise<ApiKeyStatus> {
  const statuses = await listApiKeyStatuses(db);
  const status = statuses.find((candidate) => candidate.provider === provider);
  if (!status) throw new NotFoundError(`Unknown provider ${provider}`);
  return status;
}

export function apiKeysRouter({ db, encryptionKey }: ApiKeysRouterOptions): Router {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await listApiKeyStatuses(db));
  });

  router.put("/:provider", async (request, response) => {
    const provider = parseProvider(request.params.provider);
    const { key } = apiKeyInputSchema.parse(request.body);
    await saveApiKey(db, encryptionKey, provider, key);
    response.json(await statusOf(db, provider));
  });

  router.delete("/:provider", async (request, response) => {
    const provider = parseProvider(request.params.provider);
    await deleteApiKey(db, provider);
    response.json(await statusOf(db, provider));
  });

  return router;
}
