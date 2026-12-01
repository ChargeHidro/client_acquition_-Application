import { describe, expect, it } from "vitest";
import { errorOf } from "../../test/response-body.ts";
import { useTestContext } from "../../test/test-context.ts";

const context = useTestContext();

const profile = {
  fullName: "Asha Verma",
  businessName: "Verma Software",
  positioning: "I build ERP systems for manufacturers.",
  offer: "A free 30-minute call, then a paid pilot.",
  services: ["erp-crm", "custom-software"],
  portfolioLinks: ["https://portfolio.example/erp"],
  hunterMinimumScore: 70,
  defaultCompanyCount: 20,
};

describe("/api/profile", () => {
  it("returns null before a profile is saved", async () => {
    const response = await context.api().get("/api/profile");

    expect(response.status).toBe(200);
    expect(response.body).toBeNull();
  });

  it("saves a profile and returns it on the next read", async () => {
    const saved = await context.api().put("/api/profile").send(profile);
    const read = await context.api().get("/api/profile");

    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(profile);
    expect(read.body).toEqual(profile);
  });

  it("updates the single profile row instead of adding another", async () => {
    await context.api().put("/api/profile").send(profile);
    await context
      .api()
      .put("/api/profile")
      .send({ ...profile, fullName: "Asha V." });

    const rows = await context.db.selectFrom("profile").select("fullName").execute();

    expect(rows).toEqual([{ fullName: "Asha V." }]);
  });

  it("returns field errors for an invalid profile", async () => {
    const response = await context
      .api()
      .put("/api/profile")
      .send({ ...profile, fullName: "", services: [] });

    expect(response.status).toBe(400);
    expect(errorOf(response).fieldErrors).toEqual({
      fullName: "Enter your name",
      services: "Choose at least one service",
    });
  });
});
