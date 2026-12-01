import { describe, expect, it } from "vitest";
import { errorOf } from "./test/response-body.ts";
import { useTestContext } from "./test/test-context.ts";

const context = useTestContext();

describe("app", () => {
  it("reports health", async () => {
    const response = await context.api().get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("answers unknown routes with a JSON 404", async () => {
    const response = await context.api().get("/api/nothing-here");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: "No route for GET /api/nothing-here" } });
  });

  it("rejects malformed JSON with a 400", async () => {
    const response = await context
      .api()
      .put("/api/profile")
      .set("Content-Type", "application/json")
      .send("{not json");

    expect(response.status).toBe(400);
    expect(errorOf(response).message).not.toBe("");
  });

  it("does not advertise Express", async () => {
    const response = await context.api().get("/api/health");

    expect(response.headers["x-powered-by"]).toBeUndefined();
  });
});
