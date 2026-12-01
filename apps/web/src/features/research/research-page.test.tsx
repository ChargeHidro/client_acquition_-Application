import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routePaths } from "../../app/route-paths.ts";
import { researchRunFixtures } from "../../api/mock/fixtures.ts";
import { renderApp, testApiClient } from "../../test/render-app.tsx";

describe("research page", () => {
  it("shows validation errors and does not start a run", async () => {
    const { user } = renderApp(routePaths.research);
    await screen.findByRole("list", { name: "Research runs" });

    await user.clear(screen.getByLabelText("Companies to find"));
    await user.type(screen.getByLabelText("Companies to find"), "500");
    await user.click(screen.getByRole("button", { name: "Start research" }));

    expect(screen.getByText("Enter an industry")).toBeInTheDocument();
    expect(screen.getByText("Enter an area")).toBeInTheDocument();
    expect(screen.getByText("At most 50 companies per run")).toBeInTheDocument();
    expect(screen.getByLabelText("Industry")).toHaveAttribute("aria-invalid", "true");
    const runs = screen.getByRole("list", { name: "Research runs" });
    expect(within(runs).getAllByRole("listitem")).toHaveLength(2);
  });

  it("starts a research run and lists it as queued", async () => {
    const { user } = renderApp(routePaths.research);
    await screen.findByRole("list", { name: "Research runs" });

    await user.type(screen.getByLabelText("Industry"), "Healthcare");
    await user.type(screen.getByLabelText("Area"), "Pune");
    await user.selectOptions(screen.getByLabelText("Service to sell"), "hospital-education");
    await user.click(screen.getByRole("button", { name: "Start research" }));

    expect(await screen.findByText(/Research queued/)).toBeInTheDocument();
    const runs = screen.getByRole("list", { name: "Research runs" });
    const newestRun = within(runs).getAllByRole("listitem")[0];
    if (!newestRun) throw new Error("No research runs listed");
    expect(newestRun).toHaveTextContent("Healthcare · Pune");
    expect(newestRun).toHaveTextContent("Queued");
    expect(newestRun).toHaveTextContent("0 of 20 companies");
  });

  it("shows why a run failed", async () => {
    const [firstRun] = researchRunFixtures;
    if (!firstRun) throw new Error("Missing run fixture");
    const failedRun = {
      ...firstRun,
      status: "failed" as const,
      error: "The research agent is not connected yet, so this run could not start.",
    };
    renderApp(routePaths.research, {
      apiClient: testApiClient({ listResearchRuns: () => Promise.resolve([failedRun]) }),
    });

    expect(await screen.findByText(failedRun.error)).toBeInTheDocument();
  });
});
