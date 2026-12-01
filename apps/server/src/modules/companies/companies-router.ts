import type { Database } from "@caa/db";
import type { Company } from "@caa/shared";
import { reviewStatusSchema, stageUpdateSchema } from "@caa/shared";
import { Router } from "express";
import type { Kysely } from "kysely";
import { z } from "zod";
import { NotFoundError } from "../../http/http-errors.ts";
import { setPipelineStage } from "../outreach/outreach-repository.ts";
import {
  findCompany,
  listCompanies,
  listFollowUpsDue,
  updateReviewStatus,
} from "./company-repository.ts";

const listQuerySchema = z.object({ reviewStatus: reviewStatusSchema });
const reviewStatusBodySchema = z.object({ status: reviewStatusSchema });

function companyNotFound(id: string): NotFoundError {
  return new NotFoundError(`Company ${id} not found`);
}

function parseCompanyId(id: string): string {
  if (!z.uuid().safeParse(id).success) throw companyNotFound(id);
  return id;
}

function requireCompany(company: Company | null, id: string): Company {
  if (!company) throw companyNotFound(id);
  return company;
}

export function companiesRouter(db: Kysely<Database>): Router {
  const router = Router();

  router.get("/", async (request, response) => {
    const { reviewStatus } = listQuerySchema.parse(request.query);
    response.json(await listCompanies(db, reviewStatus));
  });

  router.get("/follow-ups-due", async (_request, response) => {
    response.json(await listFollowUpsDue(db, new Date()));
  });

  router.get("/:companyId", async (request, response) => {
    const id = parseCompanyId(request.params.companyId);
    response.json(requireCompany(await findCompany(db, id), id));
  });

  router.patch("/:companyId/review-status", async (request, response) => {
    const id = parseCompanyId(request.params.companyId);
    const { status } = reviewStatusBodySchema.parse(request.body);
    response.json(requireCompany(await updateReviewStatus(db, id, status), id));
  });

  router.patch("/:companyId/pipeline-stage", async (request, response) => {
    const id = parseCompanyId(request.params.companyId);
    const { stage } = stageUpdateSchema.parse(request.body);
    if (!(await setPipelineStage(db, id, stage))) throw companyNotFound(id);
    response.json(requireCompany(await findCompany(db, id), id));
  });

  return router;
}
