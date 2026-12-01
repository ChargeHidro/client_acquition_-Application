import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import { researchTargetSchema } from "@caa/shared";
import { Router } from "express";
import type { Kysely } from "kysely";
import { ServiceUnavailableError } from "../../http/http-errors.ts";
import type { ResearchQueue } from "@caa/queue";
import {
  createResearchRun,
  listResearchRuns,
  markResearchRunFailed,
} from "./research-run-repository.ts";

const QUEUE_UNAVAILABLE_MESSAGE =
  "The research queue is not available. Check that the Redis container is running.";

interface ResearchRunsRouterOptions {
  db: Kysely<Database>;
  researchQueue: ResearchQueue;
  logger: Logger;
}

export function researchRunsRouter({
  db,
  researchQueue,
  logger,
}: ResearchRunsRouterOptions): Router {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await listResearchRuns(db));
  });

  router.post("/", async (request, response) => {
    const target = researchTargetSchema.parse(request.body);
    const run = await createResearchRun(db, target);
    try {
      await researchQueue.enqueue(run.id);
    } catch (error) {
      logger.error({ err: error, researchRunId: run.id }, "Could not queue research run");
      await markResearchRunFailed(db, run.id, QUEUE_UNAVAILABLE_MESSAGE);
      throw new ServiceUnavailableError(QUEUE_UNAVAILABLE_MESSAGE);
    }
    response.status(201).json(run);
  });

  return router;
}
