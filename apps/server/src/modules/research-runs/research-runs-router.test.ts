import { researchRunSchema } from "@caa/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { bodyOf, errorOf } from "../../test/response-body.ts";
import { useTestContext } from "../../test/test-context.ts";

const context = useTestContext();

const target = {
  industry: "Manufacturing",
  area: "Delhi NCR",
  service: "erp-crm",
  minimumProjectValueLakh: 5,
  companyCount: 20,
};

describe("/api/research-runs", () => {
  it("creates a queued run and sends it to the research queue", async () => {
    const response = await context.api().post("/api/research-runs").send(target);

    expect(response.status).toBe(201);
    const run = bodyOf(researchRunSchema, response);
    expect(run).toMatchObject({ target, status: "queued", companiesProcessed: 0 });
    expect(context.queue.enqueuedRunIds).toEqual([run.id]);
  });

  it("lists runs newest first", async () => {
    await context
      .api()
      .post("/api/research-runs")
      .send({ ...target, area: "Pune" });
    await context
      .api()
      .post("/api/research-runs")
      .send({ ...target, area: "Gurugram" });

    const response = await context.api().get("/api/research-runs");

    expect(response.status).toBe(200);
    expect(bodyOf(z.array(researchRunSchema), response).map((run) => run.target.area)).toEqual([
      "Gurugram",
      "Pune",
    ]);
  });

  it("rejects an invalid target without creating a run", async () => {
    const response = await context
      .api()
      .post("/api/research-runs")
      .send({ ...target, companyCount: 500 });

    expect(response.status).toBe(400);
    expect(errorOf(response).fieldErrors?.companyCount).toBe("At most 50 companies per run");
    expect(await context.db.selectFrom("researchRuns").selectAll().execute()).toEqual([]);
  });

  it("marks the run failed when the queue is unavailable", async () => {
    context.queue.failNextEnqueue();

    const response = await context.api().post("/api/research-runs").send(target);
    const list = await context.api().get("/api/research-runs");
    const [failedRun] = bodyOf(z.array(researchRunSchema), list);

    expect(response.status).toBe(503);
    expect(errorOf(response).message).toMatch(/Redis/);
    expect(failedRun?.status).toBe("failed");
    expect(failedRun?.error).toBe(errorOf(response).message);
  });
});
