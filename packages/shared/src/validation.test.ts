import { describe, expect, it } from "vitest";
import { profileSchema } from "./profile.ts";
import { firstFieldErrors } from "./validation.ts";

describe("firstFieldErrors", () => {
  it("keeps the first message per top-level field", () => {
    const result = profileSchema.safeParse({
      fullName: "",
      businessName: "",
      positioning: "",
      services: [],
      portfolioLinks: ["not-a-url", "also-bad"],
      hunterMinimumScore: 70,
      defaultCompanyCount: 20,
    });
    if (result.success) throw new Error("Expected validation to fail");

    expect(firstFieldErrors(result.error)).toEqual({
      fullName: "Enter your name",
      services: "Choose at least one service",
      portfolioLinks: "Each portfolio link must be a full URL",
    });
  });
});
