import { describe, expect, it } from "vitest";
import type { LeadScore } from "./scoring.ts";
import { classifyPriority, scoreCategoryMaxPoints, totalScore } from "./scoring.ts";

function buildScore(points: [number, number, number, number, number]): LeadScore {
  const [businessRelevance, softwareRequirement, buyingSignals, decisionMaker, budgetSuitability] =
    points;
  return [
    { category: "businessRelevance", points: businessRelevance, reason: "r" },
    { category: "softwareRequirement", points: softwareRequirement, reason: "r" },
    { category: "buyingSignals", points: buyingSignals, reason: "r" },
    { category: "decisionMaker", points: decisionMaker, reason: "r" },
    { category: "budgetSuitability", points: budgetSuitability, reason: "r" },
  ];
}

describe("score category limits", () => {
  it("adds up to 100 points", () => {
    const sum = Object.values(scoreCategoryMaxPoints).reduce((total, max) => total + max, 0);

    expect(sum).toBe(100);
  });
});

describe("totalScore", () => {
  it("sums the points of every category", () => {
    expect(totalScore(buildScore([20, 18, 12, 10, 5]))).toBe(65);
  });

  it("caps each category at its maximum", () => {
    expect(totalScore(buildScore([40, 25, 20, 15, 15]))).toBe(100);
  });

  it("returns zero when nothing scored", () => {
    expect(totalScore(buildScore([0, 0, 0, 0, 0]))).toBe(0);
  });
});

describe("classifyPriority", () => {
  it.each([
    [100, "high"],
    [80, "high"],
    [79, "medium"],
    [60, "medium"],
    [59, "low"],
    [0, "low"],
  ] as const)("classifies %i as %s", (total, priority) => {
    expect(classifyPriority(total)).toBe(priority);
  });
});
