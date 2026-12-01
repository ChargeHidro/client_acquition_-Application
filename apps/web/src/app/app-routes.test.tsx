import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../test/render-app.tsx";
import { routePaths } from "./route-paths.ts";

function getPageHeading() {
  return screen.getByRole("heading", { level: 1 });
}

describe("app routes", () => {
  it("shows the dashboard at the root path with the dashboard link active", () => {
    renderApp(routePaths.dashboard);

    expect(getPageHeading()).toHaveTextContent("Dashboard");
    const navigation = screen.getByRole("navigation", { name: "Main" });
    expect(within(navigation).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it.each([
    [routePaths.research, "Research"],
    [routePaths.review, "Review"],
    [routePaths.leads, "Leads"],
    [routePaths.usage, "Usage"],
    [routePaths.settings, "Settings"],
  ])("renders %s with the %s heading", (path, heading) => {
    renderApp(path);

    expect(getPageHeading()).toHaveTextContent(heading);
  });

  it("navigates between pages from the sidebar", async () => {
    const { user } = renderApp(routePaths.dashboard);
    const navigation = screen.getByRole("navigation", { name: "Main" });

    await user.click(within(navigation).getByRole("link", { name: "Leads" }));

    expect(getPageHeading()).toHaveTextContent("Leads");
    expect(within(navigation).getByRole("link", { name: "Leads" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("opens research from the dashboard", async () => {
    const { user } = renderApp(routePaths.dashboard);

    await user.click(screen.getByRole("link", { name: "New research" }));

    expect(getPageHeading()).toHaveTextContent("Research");
  });

  it("shows a not found page for unknown paths", async () => {
    const { user } = renderApp("/does-not-exist");

    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Back to dashboard" }));

    expect(getPageHeading()).toHaveTextContent("Dashboard");
  });

  it("opens the mobile menu and closes it after navigating", async () => {
    const { user } = renderApp(routePaths.dashboard);
    const menuButton = screen.getByRole("button", { name: "Open menu" });

    await user.click(menuButton);

    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    const mobileMenu = screen.getAllByRole("navigation", { name: "Main" })[1];
    if (!mobileMenu) throw new Error("Mobile menu did not open");

    await user.click(within(mobileMenu).getByRole("link", { name: "Review" }));

    expect(getPageHeading()).toHaveTextContent("Review");
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getAllByRole("navigation", { name: "Main" })).toHaveLength(1);
  });
});
