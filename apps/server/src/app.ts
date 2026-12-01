import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import type { Express } from "express";
import express, { Router } from "express";
import type { Kysely } from "kysely";
import { createErrorHandler } from "./http/error-handler.ts";
import { NotFoundError } from "./http/http-errors.ts";
import { requestLogger } from "./http/request-logger.ts";
import { apiKeysRouter } from "./modules/api-keys/api-keys-router.ts";
import { companiesRouter } from "./modules/companies/companies-router.ts";
import { getDashboardSummary } from "./modules/dashboard/dashboard-repository.ts";
import { profileRouter } from "./modules/profile/profile-router.ts";
import { researchRunsRouter } from "./modules/research-runs/research-runs-router.ts";
import { listProviderUsage } from "./modules/usage/usage-repository.ts";
import type { OutreachQueue, ResearchQueue } from "@caa/queue";
import { outreachRouter } from "./modules/outreach/outreach-router.ts";

const JSON_BODY_LIMIT = "100kb";

export interface AppDependencies {
  db: Kysely<Database>;
  researchQueue: ResearchQueue;
  outreachQueue: OutreachQueue;
  encryptionKey: Buffer;
  logger: Logger;
}

function apiRouter({
  db,
  researchQueue,
  outreachQueue,
  encryptionKey,
  logger,
}: AppDependencies): Router {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });
  router.get("/dashboard", async (_request, response) => {
    response.json(await getDashboardSummary(db));
  });
  router.get("/provider-usage", async (_request, response) => {
    response.json(await listProviderUsage(db));
  });
  router.use("/research-runs", researchRunsRouter({ db, researchQueue, logger }));
  router.use("/companies/:companyId/outreach", outreachRouter({ db, outreachQueue, logger }));
  router.use("/companies", companiesRouter(db));
  router.use("/profile", profileRouter(db));
  router.use("/api-keys", apiKeysRouter({ db, encryptionKey }));

  return router;
}

export function createApp(dependencies: AppDependencies): Express {
  const app = express();
  app.disable("x-powered-by");
  app.use(requestLogger(dependencies.logger));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use("/api", apiRouter(dependencies));
  app.use((request, _response, next) => {
    next(new NotFoundError(`No route for ${request.method} ${request.path}`));
  });
  app.use(createErrorHandler(dependencies.logger));
  return app;
}
