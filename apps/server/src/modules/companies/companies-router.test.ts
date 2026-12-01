import { companySchema, scoreCategories, totalScore } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { insertCompany, insertResearchRun } from "../../test/seed.ts";
import { bodyOf } from "../../test/response-body.ts";
import { useTestContext } from "../../test/test-context.ts";

const companyListSchema = z.array(companySchema);

function namesOf(response: { body: unknown }): string[] {
  return bodyOf(companyListSchema, response).map((company) => company.name);
}

const context = useTestContext();

const MISSING_COMPANY_ID = "00000000-0000-4000-8000-000000000000";

async function seedCompanies() {
  const researchRunId = await insertResearchRun(context.db);
  const medium = await insertCompany(context.db, {
    researchRunId,
    name: "Medium Gears",
    totalScore: 65,
  });
  const high = await insertCompany(context.db, {
    researchRunId,
    name: "High Castings",
    totalScore: 88,
    contactNames: ["Ravi Mehta"],
  });
  const kept = await insertCompany(context.db, {
    researchRunId,
    name: "Kept Plastics",
    totalScore: 75,
    reviewStatus: "kept",
  });
  return { researchRunId, medium, high, kept };
}

describe("/api/companies", () => {
  it("lists companies with a review status, best score first", async () => {
    await seedCompanies();

    const response = await context.api().get("/api/companies?reviewStatus=pending");

    expect(response.status).toBe(200);
    expect(namesOf(response)).toEqual(["High Castings", "Medium Gears"]);
  });

  it("returns a full company with score, evidence and contacts", async () => {
    const { high, researchRunId } = await seedCompanies();

    const response = await context.api().get(`/api/companies/${high}`);
    const company = bodyOf(companySchema, response);

    expect(company).toMatchObject({ id: high, researchRunId, name: "High Castings" });
    expect(company.score.map((item) => item.category)).toEqual([...scoreCategories]);
    expect(totalScore(company.score)).toBe(88);
    expect(company.evidence.map((item) => item.kind).toSorted()).toEqual(["fact", "unknown"]);
    expect(company.contacts.map((contact) => contact.name)).toEqual(["Ravi Mehta"]);
  });

  it("requires a valid review status filter", async () => {
    const response = await context.api().get("/api/companies?reviewStatus=maybe");

    expect(response.status).toBe(400);
  });

  it("answers 404 for unknown and malformed ids", async () => {
    const unknown = await context.api().get(`/api/companies/${MISSING_COMPANY_ID}`);
    const malformed = await context.api().get("/api/companies/not-a-uuid");

    expect(unknown.status).toBe(404);
    expect(malformed.status).toBe(404);
  });

  it("changes the review status", async () => {
    const { high } = await seedCompanies();

    const response = await context
      .api()
      .patch(`/api/companies/${high}/review-status`)
      .send({ status: "kept" });
    const kept = await context.api().get("/api/companies?reviewStatus=kept");

    expect(response.status).toBe(200);
    expect(bodyOf(companySchema, response).reviewStatus).toBe("kept");
    expect(namesOf(kept)).toEqual(["High Castings", "Kept Plastics"]);
  });

  it("rejects an invalid review status change", async () => {
    const { high } = await seedCompanies();

    const response = await context
      .api()
      .patch(`/api/companies/${high}/review-status`)
      .send({ status: "archived" });

    expect(response.status).toBe(400);
  });
});
