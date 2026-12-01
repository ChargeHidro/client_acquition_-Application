import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import { OUTREACH_QUEUE_NAME, outreachJobDataSchema } from "@caa/queue";
import { LAST_FOLLOW_UP_STEP } from "@caa/shared";
import type { Job } from "bullmq";
import { Worker } from "bullmq";
import type { Kysely } from "kysely";
import type { LlmAccess } from "../llm/language-model.ts";
import { ResearchError } from "../research/research-services.ts";
import { failDrafting, saveDrafts } from "./draft-repository.ts";
import { writeDrafts } from "./draft-writer.ts";
import { loadOutreachContext } from "./outreach-context.ts";

const MISSING_PROFILE_MESSAGE =
  "Fill in your profile in Settings first, so the messages can be signed properly.";
const UNEXPECTED_FAILURE_MESSAGE = "Drafting failed unexpectedly. Check the worker logs.";
const INVALID_STEP_MESSAGE = "There are no more follow-ups to draft for this lead.";

interface OutreachWorkerOptions {
  db: Kysely<Database>;
  redisUrl: string;
  keyPrefix: string;
  llm: LlmAccess;
  logger: Logger;
}

export interface OutreachWorker {
  close: () => Promise<void>;
}

export function createDraftingProcessor({
  db,
  llm,
  logger,
}: Pick<OutreachWorkerOptions, "db" | "llm" | "logger">) {
  async function draft(companyId: string, step: number): Promise<void> {
    if (step > LAST_FOLLOW_UP_STEP) throw new ResearchError(INVALID_STEP_MESSAGE);
    const loaded = await loadOutreachContext(db, companyId);
    if (!loaded.found && loaded.missing === "company") {
      logger.info({ companyId }, "Skipping drafts for a company that no longer exists");
      return;
    }
    if (!loaded.found) throw new ResearchError(MISSING_PROFILE_MESSAGE);
    const model = await llm.openModel(null);
    const drafts = await writeDrafts(model, loaded.context, step);
    await saveDrafts(db, companyId, step, drafts);
    logger.info({ companyId, step, drafts: drafts.length }, "Outreach drafts written");
  }

  return async (job: Job): Promise<void> => {
    const { companyId, step } = outreachJobDataSchema.parse(job.data);
    try {
      await draft(companyId, step);
    } catch (error) {
      const explained = llm.asResearchError(error);
      logger.error({ err: error, companyId }, "Outreach drafting failed");
      const message =
        explained instanceof ResearchError ? explained.message : UNEXPECTED_FAILURE_MESSAGE;
      await failDrafting(db, companyId, message);
    }
  };
}

export function startOutreachWorker(options: OutreachWorkerOptions): OutreachWorker {
  const worker = new Worker(OUTREACH_QUEUE_NAME, createDraftingProcessor(options), {
    connection: { url: options.redisUrl, maxRetriesPerRequest: null },
    prefix: options.keyPrefix,
    concurrency: 1,
  });
  worker.on("error", (error) => {
    options.logger.error({ err: error }, "Outreach worker connection error");
  });
  return { close: () => worker.close() };
}
