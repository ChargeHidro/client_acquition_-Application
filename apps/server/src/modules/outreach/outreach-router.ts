import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import type { OutreachQueue } from "@caa/queue";
import type { OutreachState } from "@caa/shared";
import { draftRequestSchema, draftUpdateSchema, noteInputSchema } from "@caa/shared";
import { Router } from "express";
import type { Kysely } from "kysely";
import { z } from "zod";
import { ConflictError, NotFoundError, ServiceUnavailableError } from "../../http/http-errors.ts";
import type { DraftChange } from "./outreach-repository.ts";
import {
  addNote,
  getOutreachState,
  markDraftSent,
  markDraftingFailed,
  startDrafting,
  updateDraft,
} from "./outreach-repository.ts";

const QUEUE_UNAVAILABLE_MESSAGE =
  "The drafting queue is not available. Check that the Redis container is running.";
const ALREADY_DRAFTING_MESSAGE = "Messages are already being drafted for this lead.";
const ALREADY_SENT_MESSAGE = "This message is already marked as sent.";

interface OutreachRouterOptions {
  db: Kysely<Database>;
  outreachQueue: OutreachQueue;
  logger: Logger;
}

const companyParamsSchema = z.object({ companyId: z.uuid() });
const draftParamsSchema = companyParamsSchema.extend({ draftId: z.uuid() });

function companyIdOf(params: unknown): string {
  const parsed = companyParamsSchema.safeParse(params);
  if (!parsed.success) throw new NotFoundError("Company not found");
  return parsed.data.companyId;
}

function draftParamsOf(params: unknown): { companyId: string; draftId: string } {
  const parsed = draftParamsSchema.safeParse(params);
  if (!parsed.success) throw new NotFoundError("Draft not found");
  return parsed.data;
}

function requireChange(change: DraftChange, draftId: string): void {
  if (change === "missing") throw new NotFoundError(`Draft ${draftId} not found`);
  if (change === "already-sent") throw new ConflictError(ALREADY_SENT_MESSAGE);
}

export function outreachRouter({ db, outreachQueue, logger }: OutreachRouterOptions): Router {
  const router = Router({ mergeParams: true });

  async function stateOf(companyId: string): Promise<OutreachState> {
    const state = await getOutreachState(db, companyId);
    if (!state) throw new NotFoundError(`Company ${companyId} not found`);
    return state;
  }

  router.get("/", async (request, response) => {
    const companyId = companyIdOf(request.params);
    response.json(await stateOf(companyId));
  });

  router.post("/drafts", async (request, response) => {
    const companyId = companyIdOf(request.params);
    const { step } = draftRequestSchema.parse(request.body);
    await stateOf(companyId);
    if (!(await startDrafting(db, companyId))) throw new ConflictError(ALREADY_DRAFTING_MESSAGE);
    try {
      await outreachQueue.enqueueDrafts({ companyId, step });
    } catch (error) {
      logger.error({ err: error, companyId }, "Could not queue outreach drafting");
      await markDraftingFailed(db, companyId, QUEUE_UNAVAILABLE_MESSAGE);
      throw new ServiceUnavailableError(QUEUE_UNAVAILABLE_MESSAGE);
    }
    response.status(202).json(await stateOf(companyId));
  });

  router.patch("/drafts/:draftId", async (request, response) => {
    const { companyId, draftId } = draftParamsOf(request.params);
    const update = draftUpdateSchema.parse(request.body);
    requireChange(await updateDraft(db, companyId, draftId, update), draftId);
    response.json(await stateOf(companyId));
  });

  router.post("/drafts/:draftId/sent", async (request, response) => {
    const { companyId, draftId } = draftParamsOf(request.params);
    requireChange(await markDraftSent(db, companyId, draftId, new Date()), draftId);
    response.json(await stateOf(companyId));
  });

  router.post("/notes", async (request, response) => {
    const companyId = companyIdOf(request.params);
    const { body } = noteInputSchema.parse(request.body);
    if (!(await addNote(db, companyId, body))) {
      throw new NotFoundError(`Company ${companyId} not found`);
    }
    response.status(201).json(await stateOf(companyId));
  });

  return router;
}
