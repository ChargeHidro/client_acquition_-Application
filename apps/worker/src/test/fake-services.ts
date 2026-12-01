import type { CompanyCandidate } from "@caa/queue";
import { scoreCategories, scoreCategoryMaxPoints } from "@caa/shared";
import type {
  DiscoveryRequest,
  InvestigatedCompany,
  ResearchServices,
} from "../research/research-services.ts";

export function candidate(name: string): CompanyCandidate {
  const domain = `${name.toLowerCase()}.example`;
  return { name, website: `https://${domain}`, domain, location: "Manesar, Haryana" };
}

function scoreOf(total: number) {
  let remaining = total;
  return scoreCategories.map((category) => {
    const points = Math.min(remaining, scoreCategoryMaxPoints[category]);
    remaining -= points;
    return { category, points, reason: `Reason for ${category}` };
  });
}

export function investigatedCompany(found: CompanyCandidate, total = 75): InvestigatedCompany {
  return {
    name: found.name,
    website: found.website,
    industry: "Manufacturing",
    location: found.location,
    sizeLabel: "50–200 employees",
    summary: `${found.name} makes auto parts.`,
    likelyNeed: "Production tracking",
    score: scoreOf(total),
    evidence: [
      {
        kind: "fact",
        statement: "Runs two plants.",
        sourceUrl: `${found.website}/about`,
        quote: "our two plants",
        verified: true,
        pageCaptureId: null,
      },
    ],
    contacts: [
      {
        name: "Ravi Mehta",
        title: "Managing Director",
        email: null,
        emailSource: null,
        linkedinUrl: null,
        sourceUrl: `${found.website}/team`,
      },
    ],
    channels: [
      { kind: "email", value: `sales@${found.domain}`, sourceUrl: `${found.website}/contact` },
    ],
  };
}

interface FakeServicesOptions {
  candidates: CompanyCandidate[];
  discoveryError?: Error;
  failingDomains?: string[];
  companyError?: Error;
}

export interface FakeServices extends ResearchServices {
  discoveryRequests: DiscoveryRequest[];
  investigatedDomains: string[];
}

export function fakeServices({
  candidates,
  discoveryError,
  failingDomains = [],
  companyError,
}: FakeServicesOptions): FakeServices {
  const discoveryRequests: DiscoveryRequest[] = [];
  const investigatedDomains: string[] = [];
  return {
    discoveryRequests,
    investigatedDomains,
    discovery: {
      discover: (request) => {
        discoveryRequests.push(request);
        return discoveryError ? Promise.reject(discoveryError) : Promise.resolve(candidates);
      },
    },
    investigator: {
      investigate: ({ candidate: found }) => {
        investigatedDomains.push(found.domain);
        if (failingDomains.includes(found.domain)) {
          return Promise.reject(companyError ?? new Error(`Could not read ${found.domain}`));
        }
        return Promise.resolve(investigatedCompany(found));
      },
    },
  };
}
