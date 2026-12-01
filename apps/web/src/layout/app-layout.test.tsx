import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routePaths } from "../app/route-paths.ts";
import { renderApp, testApiClient } from "../test/render-app.tsx";

describe("app layout", () => {
  it("shows the demo banner in demo mode", async () => {
    renderApp(routePaths.dashboard);

    expect(await screen.findByText("Demo mode.")).toBeInTheDocument();
  });

  it("hides the demo banner when connected to the real API", async () => {
    renderApp(routePaths.dashboard, { apiClient: testApiClient({ isDemo: false }) });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.queryByText("Demo mode.")).not.toBeInTheDocument();
  });
});
