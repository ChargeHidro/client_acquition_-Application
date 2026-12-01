import type {
  ApiKeyStatus,
  Company,
  DashboardSummary,
  LeadActivity,
  OutreachDraft,
  OutreachState,
  ResearchRun,
} from "@caa/shared";
import {
  FIRST_MESSAGE_STEP,
  STAGES_WITHOUT_FOLLOW_UP,
  apiKeyInputSchema,
  classifyPriority,
  nextFollowUpAt,
  outreachChannelLabels,
  pipelineStageLabels,
  stepLabel,
  profileSchema,
  providers,
  researchTargetSchema,
  totalScore,
} from "@caa/shared";
import type { ApiClient } from "../api-client.ts";
import { NotFoundError } from "../api-client.ts";
import {
  companyFixtures,
  profileFixture,
  providerUsageFixtures,
  researchRunFixtures,
} from "./fixtures.ts";

const DEFAULT_DELAY_MS = 250;

interface MockApiOptions {
  delayMs?: number;
}

function wait(delayMs: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

function byScoreDescending(first: Company, second: Company): number {
  return totalScore(second.score) - totalScore(first.score);
}

function isHighPriority(company: Company): boolean {
  return classifyPriority(totalScore(company.score)) === "high";
}

export function createMockApiClient({
  delayMs = DEFAULT_DELAY_MS,
}: MockApiOptions = {}): ApiClient {
  const runs = structuredClone(researchRunFixtures);
  const companies = structuredClone(companyFixtures);
  const usage = structuredClone(providerUsageFixtures);
  let profile = structuredClone(profileFixture);
  let nextRunNumber = runs.length + 1;
  const apiKeys: ApiKeyStatus[] = providers.map((provider) => ({
    provider,
    connected: false,
    updatedAt: null,
  }));

  async function respond<T>(value: T): Promise<T> {
    await wait(delayMs);
    return structuredClone(value);
  }

  const outreach = new Map<string, OutreachState>();
  let nextId = 1;

  function newId(prefix: string): string {
    nextId += 1;
    return `${prefix}-${String(nextId)}`;
  }

  function outreachOf(companyId: string): OutreachState {
    findCompany(companyId);
    const existing = outreach.get(companyId);
    if (existing) return existing;
    const created: OutreachState = {
      draftStatus: "idle",
      draftError: null,
      drafts: [],
      activities: [],
    };
    outreach.set(companyId, created);
    return created;
  }

  function addActivity(state: OutreachState, kind: LeadActivity["kind"], body: string): void {
    state.activities.unshift({
      id: newId("activity"),
      kind,
      body,
      createdAt: new Date().toISOString(),
    });
  }

  function demoDrafts(company: Company, step: number): OutreachDraft[] {
    const [contact] = company.contacts;
    const greeting = contact ? `Dear ${contact.name}` : `Hello ${company.name} team`;
    const draft = (
      channel: OutreachDraft["channel"],
      body: string,
      subject: string | null = null,
    ): OutreachDraft => ({
      id: newId("draft"),
      step,
      channel,
      subject,
      body,
      status: "draft",
      sentAt: null,
      createdAt: new Date().toISOString(),
    });
    const isFirst = step === FIRST_MESSAGE_STEP;
    const email = draft(
      "email",
      `${greeting},

${isFirst ? `I came across ${company.name}. ${company.likelyNeed} is something I help companies like yours with.` : "Following up on my earlier note."} Would a 15-minute call this week be useful?

If this isn't relevant, just reply "no" and I won't write again.

Demo Developer`,
      isFirst ? `An idea for ${company.name}` : `Re: An idea for ${company.name}`,
    );
    const whatsapp = draft(
      "whatsapp",
      `${greeting}, this is a demo message about ${company.likelyNeed.toLowerCase()}.`,
    );
    if (!isFirst) return [email, whatsapp];
    return [
      email,
      draft("linkedin", `Hello, I build software for companies like ${company.name}.`),
      whatsapp,
    ];
  }

  function findCompany(id: string): Company {
    const company = companies.find((candidate) => candidate.id === id);
    if (!company) throw new NotFoundError(`Company ${id} not found`);
    return company;
  }

  function setApiKeyStatus(provider: ApiKeyStatus["provider"], connected: boolean): ApiKeyStatus {
    const status: ApiKeyStatus = {
      provider,
      connected,
      updatedAt: connected ? new Date().toISOString() : null,
    };
    const index = apiKeys.findIndex((candidate) => candidate.provider === provider);
    apiKeys[index] = status;
    return status;
  }

  function summarize(): DashboardSummary {
    const activeCompanies = companies.filter((company) => company.reviewStatus !== "rejected");
    return {
      companiesResearched: companies.length,
      awaitingReview: companies.filter((company) => company.reviewStatus === "pending").length,
      highPriorityLeads: activeCompanies.filter(isHighPriority).length,
      keptLeads: companies.filter((company) => company.reviewStatus === "kept").length,
      decisionMakersFound: activeCompanies.reduce(
        (count, company) => count + company.contacts.length,
        0,
      ),
      followUpsDue: companies.filter(
        (company) =>
          company.reviewStatus === "kept" &&
          company.nextFollowUpAt !== null &&
          new Date(company.nextFollowUpAt) <= new Date(),
      ).length,
    };
  }

  return {
    isDemo: true,

    getDashboardSummary: () => respond(summarize()),

    listResearchRuns: () => respond(runs),

    startResearchRun: (target) => {
      const run: ResearchRun = {
        id: `run-${String(nextRunNumber)}`,
        target: researchTargetSchema.parse(target),
        status: "queued",
        companiesProcessed: 0,
        createdAt: new Date().toISOString(),
        completedAt: null,
        error: null,
      };
      nextRunNumber += 1;
      runs.unshift(run);
      return respond(run);
    },

    listCompanies: ({ reviewStatus }) =>
      respond(
        companies
          .filter((company) => company.reviewStatus === reviewStatus)
          .sort(byScoreDescending),
      ),

    getCompany: async (id) => {
      await wait(delayMs);
      return structuredClone(findCompany(id));
    },

    setReviewStatus: async (id, status) => {
      await wait(delayMs);
      const company = findCompany(id);
      company.reviewStatus = status;
      return structuredClone(company);
    },

    setPipelineStage: async (id, stage) => {
      await wait(delayMs);
      const company = findCompany(id);
      if (company.pipelineStage !== stage) {
        addActivity(
          outreachOf(id),
          "stage-changed",
          `Moved from ${pipelineStageLabels[company.pipelineStage]} to ${pipelineStageLabels[stage]}`,
        );
      }
      company.pipelineStage = stage;
      if (STAGES_WITHOUT_FOLLOW_UP.includes(stage)) company.nextFollowUpAt = null;
      return structuredClone(company);
    },

    listFollowUpsDue: () =>
      respond(
        companies.filter(
          (company) =>
            company.reviewStatus === "kept" &&
            company.nextFollowUpAt !== null &&
            new Date(company.nextFollowUpAt) <= new Date(),
        ),
      ),

    getOutreach: async (companyId) => {
      await wait(delayMs);
      return structuredClone(outreachOf(companyId));
    },

    requestDrafts: async (companyId, step) => {
      await wait(delayMs);
      const state = outreachOf(companyId);
      state.drafts = [
        ...demoDrafts(findCompany(companyId), step),
        ...state.drafts.filter((draft) => draft.step !== step || draft.status === "sent"),
      ];
      addActivity(state, "drafts-created", `Drafted ${stepLabel(step)}`);
      return structuredClone(state);
    },

    updateDraft: async (companyId, draftId, update) => {
      await wait(delayMs);
      const state = outreachOf(companyId);
      const draft = state.drafts.find((candidate) => candidate.id === draftId);
      if (!draft) throw new NotFoundError(`Draft ${draftId} not found`);
      draft.subject = draft.channel === "email" ? update.subject : null;
      draft.body = update.body;
      return structuredClone(state);
    },

    markDraftSent: async (companyId, draftId) => {
      await wait(delayMs);
      const state = outreachOf(companyId);
      const company = findCompany(companyId);
      const draft = state.drafts.find((candidate) => candidate.id === draftId);
      if (!draft) throw new NotFoundError(`Draft ${draftId} not found`);
      const now = new Date();
      draft.status = "sent";
      draft.sentAt = now.toISOString();
      if (company.pipelineStage === "new") company.pipelineStage = "contacted";
      company.nextFollowUpAt = STAGES_WITHOUT_FOLLOW_UP.includes(company.pipelineStage)
        ? null
        : (nextFollowUpAt(draft.step, now)?.toISOString() ?? null);
      addActivity(
        state,
        "message-sent",
        `Sent ${outreachChannelLabels[draft.channel]} (${stepLabel(draft.step)})`,
      );
      return structuredClone(state);
    },

    addNote: async (companyId, body) => {
      await wait(delayMs);
      const state = outreachOf(companyId);
      addActivity(state, "note", body);
      return structuredClone(state);
    },

    listProviderUsage: () => respond(usage),

    getProfile: () => respond(profile),

    updateProfile: (nextProfile) => {
      profile = profileSchema.parse(nextProfile);
      return respond(profile);
    },

    listApiKeys: () => respond(apiKeys),

    saveApiKey: (provider, key) => {
      apiKeyInputSchema.parse({ key });
      return respond(setApiKeyStatus(provider, true));
    },

    deleteApiKey: (provider) => respond(setApiKeyStatus(provider, false)),
  };
}
