import type { Database } from "@caa/db";
import type { Logger } from "@caa/logger";
import type { CompanyCandidate } from "@caa/queue";
import {
  COMPANY_QUEUE_NAME,
  DISCOVER_COMPANIES_JOB,
  FINALIZE_RUN_JOB,
  INVESTIGATE_COMPANY_JOB,
  RESEARCH_QUEUE_NAME,
  companyJobDataSchema,
  companyJobId,
  finalizeJobId,
  runJobDataSchema,
} from "@caa/queue";
import type { Job } from "bullmq";
import { FlowProducer, UnrecoverableError, Worker } from "bullmq";
import type { Kysely } from "kysely";
import { saveInvestigatedCompany } from "./company-repository.ts";
import type { ResearchServices } from "./research-services.ts";
import { ResearchError } from "./research-services.ts";
import {
  claimQueuedRun,
  completeRun,
  failRun,
  findRunningTarget,
  isKnownDomain,
  knownDomains,
  noteRunProblem,
} from "./run-repository.ts";

const COMPANY_JOB_ATTEMPTS = 2;
const DEFAULT_RETRY_DELAY_MS = 10_000;
const JOBS_TO_KEEP = 1000;
const UNEXPECTED_FAILURE_MESSAGE =
  "Research failed unexpectedly. Check the worker logs for details.";

export interface ResearchWorkersOptions {
  db: Kysely<Database>;
  redisUrl: string;
  keyPrefix: string;
  logger: Logger;
  services: ResearchServices;
  companyConcurrency: number;
  retryDelayMs?: number;
}

export interface ResearchWorkers {
  close: () => Promise<void>;
}

function isFinalAttempt(job: Job): boolean {
  return job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
}

function userFacingMessage(error: unknown): string {
  return error instanceof ResearchError ? error.message : UNEXPECTED_FAILURE_MESSAGE;
}

function companyProblem(candidate: CompanyCandidate, error: unknown): string {
  return `Some companies could not be researched. Latest: ${candidate.name} — ${userFacingMessage(error)}`;
}

function newCandidates(
  candidates: CompanyCandidate[],
  known: ReadonlySet<string>,
  limit: number,
): CompanyCandidate[] {
  const seen = new Set(known);
  const selected: CompanyCandidate[] = [];
  for (const candidate of candidates) {
    if (selected.length === limit) break;
    if (seen.has(candidate.domain)) continue;
    seen.add(candidate.domain);
    selected.push(candidate);
  }
  return selected;
}

export function startResearchWorkers({
  db,
  redisUrl,
  keyPrefix,
  logger,
  services,
  companyConcurrency,
  retryDelayMs = DEFAULT_RETRY_DELAY_MS,
}: ResearchWorkersOptions): ResearchWorkers {
  const connection = { url: redisUrl, maxRetriesPerRequest: null };
  const flowProducer = new FlowProducer({ connection, prefix: keyPrefix });

  async function addCompanyJobs(researchRunId: string, candidates: CompanyCandidate[]) {
    await flowProducer.add({
      name: FINALIZE_RUN_JOB,
      queueName: RESEARCH_QUEUE_NAME,
      data: { researchRunId },
      opts: { jobId: finalizeJobId(researchRunId), removeOnComplete: JOBS_TO_KEEP },
      children: candidates.map((candidate) => ({
        name: INVESTIGATE_COMPANY_JOB,
        queueName: COMPANY_QUEUE_NAME,
        data: { researchRunId, candidate },
        opts: {
          jobId: companyJobId(researchRunId, candidate.domain),
          attempts: COMPANY_JOB_ATTEMPTS,
          backoff: { type: "exponential", delay: retryDelayMs },
          ignoreDependencyOnFailure: true,
          removeOnComplete: JOBS_TO_KEEP,
          removeOnFail: JOBS_TO_KEEP,
        },
      })),
    });
  }

  async function discoverCompanies(job: Job): Promise<void> {
    const { researchRunId } = runJobDataSchema.parse(job.data);
    const target =
      job.attemptsMade === 0
        ? await claimQueuedRun(db, researchRunId)
        : await findRunningTarget(db, researchRunId);
    if (!target) {
      logger.info({ researchRunId }, "Skipping research run that is not waiting to start");
      return;
    }

    try {
      const known = await knownDomains(db);
      const discovered = await services.discovery.discover({
        researchRunId,
        target,
        limit: target.companyCount,
        knownDomains: known,
      });
      const candidates = newCandidates(discovered, known, target.companyCount);
      logger.info({ researchRunId, companies: candidates.length }, "Companies discovered");
      if (candidates.length === 0) {
        await completeRun(db, researchRunId);
        return;
      }
      await addCompanyJobs(researchRunId, candidates);
    } catch (error) {
      if (error instanceof ResearchError || isFinalAttempt(job)) {
        logger.error({ err: error, researchRunId }, "Research run failed");
        await failRun(db, researchRunId, userFacingMessage(error));
      }
      throw error instanceof ResearchError ? new UnrecoverableError(error.message) : error;
    }
  }

  async function finalizeRun(job: Job): Promise<void> {
    const { researchRunId } = runJobDataSchema.parse(job.data);
    await completeRun(db, researchRunId);
    logger.info({ researchRunId }, "Research run completed");
  }

  async function investigateCompany(job: Job): Promise<void> {
    const { researchRunId, candidate } = companyJobDataSchema.parse(job.data);
    const target = await findRunningTarget(db, researchRunId);
    if (!target || (await isKnownDomain(db, candidate.domain))) {
      logger.info({ researchRunId, domain: candidate.domain }, "Skipping company");
      return;
    }
    try {
      const company = await services.investigator.investigate({ candidate, target, researchRunId });
      await saveInvestigatedCompany(db, { researchRunId, domain: candidate.domain, company });
      logger.info({ researchRunId, domain: candidate.domain }, "Company researched");
    } catch (error) {
      if (error instanceof ResearchError || isFinalAttempt(job)) {
        logger.warn({ err: error, researchRunId, domain: candidate.domain }, "Company skipped");
        await noteRunProblem(db, researchRunId, companyProblem(candidate, error));
      }
      throw error instanceof ResearchError ? new UnrecoverableError(error.message) : error;
    }
  }

  const researchWorker = new Worker(
    RESEARCH_QUEUE_NAME,
    async (job) => {
      if (job.name === DISCOVER_COMPANIES_JOB) return discoverCompanies(job);
      if (job.name === FINALIZE_RUN_JOB) return finalizeRun(job);
      throw new UnrecoverableError(`Unknown research job ${job.name}`);
    },
    { connection, prefix: keyPrefix, concurrency: 1 },
  );

  const companyWorker = new Worker(COMPANY_QUEUE_NAME, investigateCompany, {
    connection,
    prefix: keyPrefix,
    concurrency: companyConcurrency,
  });

  for (const worker of [researchWorker, companyWorker]) {
    worker.on("failed", (job, error) => {
      logger.warn({ err: error, jobName: job?.name, jobId: job?.id }, "Job attempt failed");
    });
    worker.on("error", (error) => {
      logger.error({ err: error }, "Worker connection error");
    });
  }

  return {
    close: async () => {
      await Promise.all([researchWorker.close(), companyWorker.close()]);
      await flowProducer.close();
    },
  };
}
