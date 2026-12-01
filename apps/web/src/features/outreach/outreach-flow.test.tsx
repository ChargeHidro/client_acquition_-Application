import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { leadDetailPath, routePaths } from "../../app/route-paths.ts";
import { renderApp, testApiClient } from "../../test/render-app.tsx";

const TAILSPIN = "company-tailspin";

describe("lead outreach", () => {
  it("shows how to reach the company", async () => {
    renderApp(leadDetailPath(TAILSPIN));

    expect(
      await screen.findByRole("link", { name: "sales@tailspin-electricals.example" }),
    ).toHaveAttribute("href", "mailto:sales@tailspin-electricals.example");
    expect(screen.getByRole("link", { name: "+91 98110 12345" })).toHaveAttribute(
      "href",
      "tel:+919811012345",
    );
  });

  it("drafts messages, opens them in Gmail and WhatsApp, and tracks sending", async () => {
    const { user } = renderApp(leadDetailPath(TAILSPIN));

    await user.click(await screen.findByRole("button", { name: "Draft first message" }));
    const first = await screen.findByRole("region", { name: "First message" });

    const gmail = within(first).getByRole("link", {
      name: "Open in Gmail to amit@tailspin-electricals.example",
    });
    expect(new URL(gmail.getAttribute("href") ?? "").searchParams.get("to")).toBe(
      "amit@tailspin-electricals.example",
    );
    expect(within(first).getByLabelText("Send to")).toHaveDisplayValue(
      "amit@tailspin-electricals.example",
    );
    expect(within(first).getByRole("link", { name: "Open WhatsApp" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^https:\/\/wa\.me\/919811012345\?text=/),
    );

    const [markEmailSent] = within(first).getAllByRole("button", { name: "Mark as sent" });
    if (markEmailSent === undefined) throw new Error("expected a draft to send");
    await user.click(markEmailSent);

    expect(await screen.findByText("Sent Email (First message)")).toBeInTheDocument();
    expect(screen.getByLabelText("Stage")).toHaveValue("contacted");
    expect(screen.getByText(/^Follow up /)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Draft follow-up 1" })).toBeInTheDocument();
  });

  it("saves edits before marking a draft as sent", async () => {
    const apiClient = testApiClient();
    const { user } = renderApp(leadDetailPath(TAILSPIN), { apiClient });
    await user.click(await screen.findByRole("button", { name: "Draft first message" }));
    const first = await screen.findByRole("region", { name: "First message" });
    const [message] = within(first).getAllByLabelText("Message");
    if (message === undefined) throw new Error("expected a draft");

    await user.clear(message);
    await user.type(message, "My own words");
    const [markSent] = within(first).getAllByRole("button", { name: "Mark as sent" });
    if (markSent === undefined) throw new Error("expected a draft to send");
    await user.click(markSent);

    await screen.findByText("Sent Email (First message)");
    const state = await apiClient.getOutreach(TAILSPIN);
    expect(state.drafts.find((draft) => draft.channel === "email")?.body).toBe("My own words");
  });

  it("adds notes and moves the lead through the pipeline", async () => {
    const { user } = renderApp(leadDetailPath(TAILSPIN));
    await screen.findByRole("button", { name: "Draft first message" });

    await user.type(screen.getByLabelText("Note"), "Called, MD is travelling");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    await user.selectOptions(screen.getByLabelText("Stage"), "meeting");

    expect(await screen.findByText("Called, MD is travelling")).toBeInTheDocument();
    expect(await screen.findByText("Moved from New to Meeting")).toBeInTheDocument();
  });

  it("lists due follow-ups on the dashboard", async () => {
    const apiClient = testApiClient();
    await apiClient.requestDrafts(TAILSPIN, 0);
    const state = await apiClient.getOutreach(TAILSPIN);
    const email = state.drafts.find((draft) => draft.channel === "email");
    if (email === undefined) throw new Error("expected an email draft");
    await apiClient.markDraftSent(TAILSPIN, email.id);
    const listFollowUpsDue = async () => {
      const company = await apiClient.getCompany(TAILSPIN);
      return [{ ...company, nextFollowUpAt: "2026-01-01T00:00:00.000Z" }];
    };

    renderApp(routePaths.dashboard, { apiClient: { ...apiClient, listFollowUpsDue } });

    const list = await screen.findByRole("list", { name: "Follow-ups due" });
    expect(within(list).getByText("Tailspin Electricals")).toBeInTheDocument();
  });
});
