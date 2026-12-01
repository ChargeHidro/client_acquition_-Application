import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { routePaths } from "../../app/route-paths.ts";
import { renderApp, testApiClient } from "../../test/render-app.tsx";

describe("settings page", () => {
  it("loads the saved profile", async () => {
    renderApp(routePaths.settings);

    expect(await screen.findByLabelText("Your name")).toHaveValue("Demo User");
    expect(screen.getByLabelText("ERP / CRM")).toBeChecked();
    expect(screen.getByLabelText("Startup MVP")).toBeChecked();
    expect(screen.getByLabelText("Logistics & fleet")).not.toBeChecked();
  });

  it("starts with defaults when no profile is saved yet", async () => {
    renderApp(routePaths.settings, {
      apiClient: testApiClient({ getProfile: () => Promise.resolve(null) }),
    });

    expect(await screen.findByLabelText("Your name")).toHaveValue("");
    expect(screen.getByLabelText("Minimum score for Hunter lookups")).toHaveValue(70);
    expect(screen.getByLabelText("Default companies per run")).toHaveValue(20);
    expect(screen.getByLabelText("ERP / CRM")).not.toBeChecked();
  });

  it("rejects invalid input", async () => {
    const { user } = renderApp(routePaths.settings);
    const nameInput = await screen.findByLabelText("Your name");

    await user.clear(nameInput);
    await user.type(screen.getByLabelText("Portfolio links"), "not a url");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(screen.getByText("Enter your name")).toBeInTheDocument();
    expect(screen.getByText("Each portfolio link must be a full URL")).toBeInTheDocument();
    expect(screen.queryByText("Profile saved.")).not.toBeInTheDocument();
  });

  it("saves a valid profile", async () => {
    const { user } = renderApp(routePaths.settings);
    const nameInput = await screen.findByLabelText("Your name");

    await user.clear(nameInput);
    await user.type(nameInput, "Asha Verma");
    await user.click(screen.getByLabelText("Logistics & fleet"));
    await user.type(screen.getByLabelText("Portfolio links"), "https://portfolio.example/erp");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    expect(await screen.findByText("Profile saved.")).toBeInTheDocument();
  });

  it("shows provider keys as not connected", async () => {
    renderApp(routePaths.settings);

    expect(await screen.findAllByText("Not connected")).toHaveLength(4);
  });

  it("saves a key, clears the field and shows it as connected", async () => {
    const { user } = renderApp(routePaths.settings);
    const tavilyForm = await screen.findByRole("form", { name: "Tavily API key" });
    const input = within(tavilyForm).getByLabelText("Tavily");

    await user.type(input, "tvly-sample-key-123456");
    await user.click(within(tavilyForm).getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Key saved.")).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(await screen.findByText("Connected")).toBeInTheDocument();
    expect(screen.getAllByText("Not connected")).toHaveLength(3);
  });

  it("explains an invalid key without saving it", async () => {
    const { user } = renderApp(routePaths.settings);
    const geminiForm = await screen.findByRole("form", { name: "Gemini API key" });

    await user.type(within(geminiForm).getByLabelText("Gemini"), "short");
    await user.click(within(geminiForm).getByRole("button", { name: "Save" }));

    expect(screen.getByText("This key looks too short")).toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
  });

  it("removes a saved key", async () => {
    const { user } = renderApp(routePaths.settings);
    const hunterForm = await screen.findByRole("form", { name: "Hunter API key" });

    await user.type(within(hunterForm).getByLabelText("Hunter"), "hunter-sample-key-123");
    await user.click(within(hunterForm).getByRole("button", { name: "Save" }));
    await user.click(await screen.findByRole("button", { name: "Remove Hunter key" }));

    await waitFor(() => {
      expect(screen.getAllByText("Not connected")).toHaveLength(4);
    });
  });
});
