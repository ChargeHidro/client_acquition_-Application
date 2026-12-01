import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { leadDetailPath, routePaths } from "../../app/route-paths.ts";
import { renderApp } from "../../test/render-app.tsx";

describe("leads page", () => {
  it("lists kept leads with their decision-makers", async () => {
    renderApp(routePaths.leads);

    expect(await screen.findByRole("link", { name: "Tailspin Electricals" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wingtip Textiles" })).toBeInTheDocument();
    expect(screen.getByText("Amit Bansal")).toBeInTheDocument();
    expect(screen.queryByText("Litware Engineering Works")).not.toBeInTheDocument();
  });

  it("filters by priority and search text", async () => {
    const { user } = renderApp(routePaths.leads);
    await screen.findByRole("link", { name: "Tailspin Electricals" });

    await user.selectOptions(screen.getByLabelText("Filter by priority"), "high");

    expect(screen.getByRole("link", { name: "Tailspin Electricals" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Wingtip Textiles" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by priority"), "all");
    await user.type(screen.getByLabelText("Search leads"), "panipat");

    expect(screen.getByRole("link", { name: "Wingtip Textiles" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tailspin Electricals" })).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText("Search leads"));
    await user.type(screen.getByLabelText("Search leads"), "no such company");

    expect(screen.getByText("No leads match")).toBeInTheDocument();
  });

  it("opens a lead and moves it back to review", async () => {
    const { user } = renderApp(routePaths.leads);

    await user.click(await screen.findByRole("link", { name: "Wingtip Textiles" }));

    expect(await screen.findByRole("article", { name: "Wingtip Textiles" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Move back to review" }));

    await screen.findByRole("link", { name: "Tailspin Electricals" });
    expect(screen.queryByRole("link", { name: "Wingtip Textiles" })).not.toBeInTheDocument();
  });

  it("shows a not found message for an unknown lead", async () => {
    renderApp(leadDetailPath("missing-company"));

    expect(await screen.findByText("Lead not found")).toBeInTheDocument();
  });
});
