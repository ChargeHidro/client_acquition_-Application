import { describe, expect, it } from "vitest";
import { profileFixture, researchRunFixtures } from "../mock/fixtures.ts";
import { NotFoundError } from "../api-client.ts";
import { createHttpApiClient } from "./create-http-api-client.ts";

interface RecordedRequest {
  url: string;
  init: RequestInit | undefined;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function clientReturning(response: Response | Error) {
  const requests: RecordedRequest[] = [];
  const client = createHttpApiClient({
    fetchFunction: (url, init) => {
      requests.push({ url, init });
      return response instanceof Error ? Promise.reject(response) : Promise.resolve(response);
    },
  });
  return { client, requests };
}

describe("createHttpApiClient", () => {
  it("is not a demo client", () => {
    expect(clientReturning(jsonResponse(null)).client.isDemo).toBe(false);
  });

  it("reads and validates a response", async () => {
    const { client, requests } = clientReturning(jsonResponse(researchRunFixtures));

    await expect(client.listResearchRuns()).resolves.toEqual(researchRunFixtures);
    expect(requests[0]?.url).toBe("/api/research-runs");
  });

  it("sends JSON bodies with the right method", async () => {
    const { client, requests } = clientReturning(jsonResponse(profileFixture));

    await client.updateProfile(profileFixture);

    expect(requests[0]?.url).toBe("/api/profile");
    expect(requests[0]?.init?.method).toBe("PUT");
    expect(requests[0]?.init?.body).toBe(JSON.stringify(profileFixture));
  });

  it("encodes the review status filter", async () => {
    const { client, requests } = clientReturning(jsonResponse([]));

    await client.listCompanies({ reviewStatus: "kept" });

    expect(requests[0]?.url).toBe("/api/companies?reviewStatus=kept");
  });

  it("accepts a missing profile", async () => {
    const { client } = clientReturning(jsonResponse(null));

    await expect(client.getProfile()).resolves.toBeNull();
  });

  it("turns a 404 into a NotFoundError with the server message", async () => {
    const { client } = clientReturning(
      jsonResponse({ error: { message: "Company x not found" } }, 404),
    );

    const request = client.getCompany("x");

    await expect(request).rejects.toBeInstanceOf(NotFoundError);
    await expect(request).rejects.toThrow("Company x not found");
  });

  it("uses the server error message for other failures", async () => {
    const { client } = clientReturning(
      jsonResponse({ error: { message: "The research queue is not available." } }, 503),
    );

    await expect(client.listResearchRuns()).rejects.toThrow("The research queue is not available.");
  });

  it("explains when the server cannot be reached", async () => {
    const offline = clientReturning(new TypeError("Failed to fetch")).client;
    const proxyError = clientReturning(new Response("Bad gateway", { status: 502 })).client;

    await expect(offline.getDashboardSummary()).rejects.toThrow(/API server is not reachable/);
    await expect(proxyError.getDashboardSummary()).rejects.toThrow(/API server is not reachable/);
  });

  it("rejects a response that does not match the expected shape", async () => {
    const { client } = clientReturning(jsonResponse({ companiesResearched: "many" }));

    await expect(client.getDashboardSummary()).rejects.toThrow();
  });

  it("saves a key with PUT and removes it with DELETE", async () => {
    const status = { provider: "tavily", connected: true, updatedAt: "2026-12-01T10:00:00.000Z" };
    const saving = clientReturning(jsonResponse(status));
    const removing = clientReturning(
      jsonResponse({ ...status, connected: false, updatedAt: null }),
    );

    await saving.client.saveApiKey("tavily", "tvly-sample-key-123456");
    await removing.client.deleteApiKey("tavily");

    expect(saving.requests[0]?.url).toBe("/api/api-keys/tavily");
    expect(saving.requests[0]?.init?.method).toBe("PUT");
    expect(saving.requests[0]?.init?.body).toBe(JSON.stringify({ key: "tvly-sample-key-123456" }));
    expect(removing.requests[0]?.init?.method).toBe("DELETE");
    expect(removing.requests[0]?.init?.body).toBeUndefined();
  });
});
