import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { reviewCompanyPath, routePaths } from "../../app/route-paths.ts";
import { renderApp } from "../../test/render-app.tsx";

function reviewQueue() {
  return screen.findByRole("list", { name: "Companies awaiting review" });
}

describe("review page", () => {
  it("selects the highest scoring company first", async () => {
    renderApp(routePaths.review);

    const detail = await screen.findByRole("article", {
      name: "Northwind Auto Components Pvt Ltd",
    });

    expect(within(detail).getByText("84 · High")).toBeInTheDocument();
    expect(within(detail).getByText("Rajesh Malhotra")).toBeInTheDocument();
  });

  it("separates verified facts from unverified ones", async () => {
    renderApp(reviewCompanyPath("company-contoso"));

    const verified = await screen.findByRole("region", { name: "Verified facts" });
    const unverified = screen.getByRole("region", { name: "Unverified facts" });

    expect(verified).toHaveTextContent("Opened a new export unit in 2026.");
    expect(unverified).toHaveTextContent("Uses Tally for accounting.");
    expect(unverified).toHaveTextContent("do not count toward the score");
  });

  it("keeps a lead, moves to the next company and lists it in leads", async () => {
    const { user } = renderApp(routePaths.review);
    await screen.findByRole("article", { name: "Northwind Auto Components Pvt Ltd" });

    await user.click(screen.getByRole("button", { name: "Keep lead" }));

    expect(
      await screen.findByRole("article", { name: "Wide World Freight Services" }),
    ).toBeInTheDocument();
    expect(within(await reviewQueue()).queryByText(/Northwind/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Leads" }));

    expect(
      await screen.findByRole("link", { name: "Northwind Auto Components Pvt Ltd" }),
    ).toBeInTheDocument();
  });

  it("rejects a lead and removes it from the queue", async () => {
    const { user } = renderApp(reviewCompanyPath("company-fabrikam"));
    await screen.findByRole("article", { name: "Fabrikam Plastics & Packaging" });

    await user.click(screen.getByRole("button", { name: "Reject" }));

    const queue = await reviewQueue();
    await screen.findByRole("article", { name: "Northwind Auto Components Pvt Ltd" });
    expect(within(queue).queryByText(/Fabrikam/)).not.toBeInTheDocument();
    expect(within(queue).getAllByRole("listitem")).toHaveLength(4);
  });
});
