import {
  apiKeyStatusSchema,
  companySchema,
  dashboardSummarySchema,
  outreachStateSchema,
  profileSchema,
  providerUsageSchema,
  researchRunSchema,
} from "@caa/shared";
import { z } from "zod";
import type { ApiClient } from "../api-client.ts";
import { NotFoundError } from "../api-client.ts";

const API_BASE_PATH = "/api";
const SERVER_UNREACHABLE_MESSAGE =
  "The API server is not reachable. Start it with npm run dev, then try again.";

const errorBodySchema = z.object({ error: z.object({ message: z.string().min(1) }) });

type FetchFunction = (input: string, init?: RequestInit) => Promise<Response>;

interface HttpApiClientOptions {
  baseUrl?: string;
  fetchFunction?: FetchFunction;
}

interface JsonBody {
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

async function readErrorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = errorBodySchema.safeParse(body);
  if (parsed.success) return parsed.data.error.message;
  if (response.status >= 500) return SERVER_UNREACHABLE_MESSAGE;
  return `Request failed with status ${String(response.status)}`;
}

function requestInit(jsonBody?: JsonBody): RequestInit {
  if (!jsonBody) return { headers: { Accept: "application/json" } };
  if (jsonBody.body === undefined) {
    return { method: jsonBody.method, headers: { Accept: "application/json" } };
  }
  return {
    method: jsonBody.method,
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(jsonBody.body),
  };
}

export function createHttpApiClient({
  baseUrl = API_BASE_PATH,
  fetchFunction = (input, init) => fetch(input, init),
}: HttpApiClientOptions = {}): ApiClient {
  async function request<T>(schema: z.ZodType<T>, path: string, jsonBody?: JsonBody): Promise<T> {
    const response = await fetchFunction(`${baseUrl}${path}`, requestInit(jsonBody)).catch(() => {
      throw new Error(SERVER_UNREACHABLE_MESSAGE);
    });
    if (response.status === 404) throw new NotFoundError(await readErrorMessage(response));
    if (!response.ok) throw new Error(await readErrorMessage(response));
    return schema.parse(await response.json());
  }

  const companyPath = (id: string) => `/companies/${encodeURIComponent(id)}`;
  const apiKeyPath = (provider: string) => `/api-keys/${encodeURIComponent(provider)}`;
  const outreachPath = (companyId: string) => `${companyPath(companyId)}/outreach`;
  const draftPath = (companyId: string, draftId: string) =>
    `${outreachPath(companyId)}/drafts/${encodeURIComponent(draftId)}`;

  return {
    isDemo: false,

    getDashboardSummary: () => request(dashboardSummarySchema, "/dashboard"),

    listResearchRuns: () => request(z.array(researchRunSchema), "/research-runs"),

    startResearchRun: (target) =>
      request(researchRunSchema, "/research-runs", { method: "POST", body: target }),

    listCompanies: ({ reviewStatus }) =>
      request(
        z.array(companySchema),
        `/companies?${new URLSearchParams({ reviewStatus }).toString()}`,
      ),

    getCompany: (id) => request(companySchema, companyPath(id)),

    setReviewStatus: (id, status) =>
      request(companySchema, `${companyPath(id)}/review-status`, {
        method: "PATCH",
        body: { status },
      }),

    setPipelineStage: (id, stage) =>
      request(companySchema, `${companyPath(id)}/pipeline-stage`, {
        method: "PATCH",
        body: { stage },
      }),

    listFollowUpsDue: () => request(z.array(companySchema), "/companies/follow-ups-due"),

    getOutreach: (companyId) => request(outreachStateSchema, outreachPath(companyId)),

    requestDrafts: (companyId, step) =>
      request(outreachStateSchema, `${outreachPath(companyId)}/drafts`, {
        method: "POST",
        body: { step },
      }),

    updateDraft: (companyId, draftId, update) =>
      request(outreachStateSchema, draftPath(companyId, draftId), {
        method: "PATCH",
        body: update,
      }),

    markDraftSent: (companyId, draftId) =>
      request(outreachStateSchema, `${draftPath(companyId, draftId)}/sent`, { method: "POST" }),

    addNote: (companyId, body) =>
      request(outreachStateSchema, `${outreachPath(companyId)}/notes`, {
        method: "POST",
        body: { body },
      }),

    listProviderUsage: () => request(z.array(providerUsageSchema), "/provider-usage"),

    getProfile: () => request(profileSchema.nullable(), "/profile"),

    updateProfile: (profile) =>
      request(profileSchema, "/profile", { method: "PUT", body: profile }),

    listApiKeys: () => request(z.array(apiKeyStatusSchema), "/api-keys"),

    saveApiKey: (provider, key) =>
      request(apiKeyStatusSchema, apiKeyPath(provider), { method: "PUT", body: { key } }),

    deleteApiKey: (provider) =>
      request(apiKeyStatusSchema, apiKeyPath(provider), { method: "DELETE" }),
  };
}
