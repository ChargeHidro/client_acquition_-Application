import { describe, expect, it } from "vitest";
import { insertCompany, insertResearchRun } from "../../test/seed.ts";
import { useTestContext } from "../../test/test-context.ts";

const context = useTestContext();

describe("/api/dashboard", () => {
  it("returns zeros for an empty database", async () => {
    const response = await context.api().get("/api/dashboard");

    expect(response.body).toEqual({
      companiesResearched: 0,
      awaitingReview: 0,
      highPriorityLeads: 0,
      keptLeads: 0,
      decisionMakersFound: 0,
      followUpsDue: 0,
    });
  });

  it("counts companies and ignores rejected ones for leads and contacts", async () => {
    const researchRunId = await insertResearchRun(context.db);
    await insertCompany(context.db, {
      researchRunId,
      name: "Pending High",
      totalScore: 85,
      contactNames: ["A", "B"],
    });
    await insertCompany(context.db, {
      researchRunId,
      name: "Kept Medium",
      totalScore: 70,
      reviewStatus: "kept",
      contactNames: ["C"],
    });
    await insertCompany(context.db, {
      researchRunId,
      name: "Rejected High",
      totalScore: 90,
      reviewStatus: "rejected",
      contactNames: ["D"],
    });

    const response = await context.api().get("/api/dashboard");

    expect(response.body).toEqual({
      companiesResearched: 3,
      awaitingReview: 1,
      highPriorityLeads: 1,
      keptLeads: 1,
      decisionMakersFound: 3,
      followUpsDue: 0,
    });
  });
});
