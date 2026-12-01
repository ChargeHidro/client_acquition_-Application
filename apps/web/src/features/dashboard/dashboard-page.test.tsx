import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routePaths } from "../../app/route-paths.ts";
import { renderApp } from "../../test/render-app.tsx";

async function statValue(label: string) {
  const stat = await screen.findByRole("group", { name: label });
  return within(stat).getByText(/^\d+$/).textContent;
}

describe("dashboard", () => {
  it("summarises research results", async () => {
    renderApp(routePaths.dashboard);

    expect(await statValue("Companies researched")).toBe("8");
    expect(await statValue("Awaiting review")).toBe("5");
    expect(await statValue("High priority")).toBe("2");
    expect(await statValue("Leads kept")).toBe("2");
    expect(await statValue("Decision-makers found")).toBe("6");
  });

  it("lists the highest scoring leads awaiting review first", async () => {
    renderApp(routePaths.dashboard);

    const list = await screen.findByRole("list", { name: "Top leads awaiting review" });
    const names = within(list)
      .getAllByRole("link")
      .map((link) => link.textContent);

    expect(names[0]).toContain("Northwind Auto Components");
    expect(names).toHaveLength(5);
  });

  it("opens the chosen lead in review", async () => {
    const { user } = renderApp(routePaths.dashboard);
    const list = await screen.findByRole("list", { name: "Top leads awaiting review" });

    await user.click(within(list).getByRole("link", { name: /Contoso Precision Castings/ }));

    expect(
      await screen.findByRole("article", { name: "Contoso Precision Castings" }),
    ).toBeInTheDocument();
  });
});
