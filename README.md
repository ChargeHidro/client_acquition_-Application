# Client Acquisition Agent

A personal AI sales assistant for an independent software developer. It finds companies that need custom software, researches them with evidence, scores them, and helps turn them into paying clients worth ₹2 lakh to ₹10 lakh or more.

> **Status:** Phase 1 in progress. Built: the web app (Dashboard, Research, Review, Leads, Usage, Settings), the API server, the database schema and the research worker. The worker runs the research pipeline, but the research agent and its tools are not connected yet, so runs currently end with "The research agent is not connected yet".

## What It Does

You choose a target:

```
Industry: Manufacturing · Area: Delhi NCR · Service: Custom ERP · Count: 20
```

The app then works in the background. It:

1. Finds candidate companies.
2. Reads their websites.
3. Identifies decision-makers.
4. Records the evidence of why each company may need software.
5. Scores each lead from 0 to 100.

You review the results and keep the best leads.

Example result:

> **ABC Auto Components Pvt Ltd** · Manesar, Haryana · **Score 78 (Medium)**
> Managing Director: Rajesh Sharma _(source: About page)_
>
> - ✅ Verified: runs 2 plants and supplies 4 OEMs _(About page, quoted)_
> - ✅ Verified: hiring an "MIS Executive – Advanced Excel" _(Careers page, quoted)_
> - 🔶 Estimate: likely needs production and inventory tracking
> - ❔ Unknown: budget, current software

## Principles

- **Evidence over guesses.** Every fact has a source URL and an exact quote, and the code checks that the quote appears on the page. Estimates and unknowns are labelled.
- **You stay in control.** Nothing is sent, quoted or promised without your approval.
- **Free first.** The app runs on free tiers. A credit guard stops calls before any limit is exceeded.
- **Respect platforms.** No scraping of Google, LinkedIn or directories, no automated LinkedIn messaging, no email guessing.
- **A workflow with one agent.** Only the per-company investigation is agentic. Everything else is predictable code.

## How It Works

```
1. PLAN         LLM writes search queries for your target
2. DISCOVER     Google Places + web search find companies; duplicates removed
3. INVESTIGATE  Agent reads websites, searches, and finds contacts (max ~10 steps per company)
4. VERIFY       Code checks every quoted fact against the captured pages
5. SCORE        0–100 score with reasons linked to evidence
6. REVIEW       You keep, reject or request deeper research
```

### Lead Scoring

| Category                       | Points |
| ------------------------------ | ------ |
| Business relevance             | 25     |
| Potential software requirement | 25     |
| Buying signals                 | 20     |
| Decision-maker identified      | 15     |
| Budget suitability             | 15     |

**80–100** high priority · **60–79** medium · **below 60** low. Unverified facts do not count toward the score.

## Architecture

```
Browser (React)
   │  REST
API server (Express) ──► Redis (BullMQ queues, cache, rate limits)
   │                          │
PostgreSQL ◄──────────── Worker (agent host)
                              │  LLM adapter ──► Gemini (swappable)
                              │  Tool gateway: allowlist · credit guard · cache · logging · page capture
                              │  MCP client
                              ▼
            MCP servers: Web Reader · Search · Places · Email Finder
```

- **Modular monolith** in one repository.
- **PostgreSQL and Redis** run in existing Docker Desktop containers. The app has its own `client_acquisition` database and uses the `caa` prefix for all Redis keys, so other projects in the same containers are not affected.
- **Agent tools come only from MCP servers.** The worker is the MCP client, and every tool call passes through the tool gateway.
- **The agent can only read.** It returns structured output that application code validates and saves.

## Tech Stack

| Layer           | Technology                                              |
| --------------- | ------------------------------------------------------- |
| Frontend        | React, TypeScript, Vite, Tailwind CSS                   |
| API             | Node.js, Express, TypeScript                            |
| Database        | PostgreSQL, Kysely                                      |
| Queue and cache | Redis, BullMQ                                           |
| Agent loop      | Vercel AI SDK                                           |
| Agent tools     | MCP servers (MCP TypeScript SDK)                        |
| LLM             | Gemini free tier (proposed), behind a swappable adapter |
| Validation      | Zod                                                     |
| Tests           | Vitest                                                  |

## External Services (Free Tiers)

| Purpose             | Service                             |
| ------------------- | ----------------------------------- |
| Find companies      | Tavily basic search (1 credit each) |
| Map data (optional) | Self-hosted OpenStreetMap Overpass  |
| Personal emails     | Hunter (only for leads scoring 70+) |
| Website reading     | Built-in MCP server                 |
| AI                  | Gemini 3.5 Flash-Lite               |

Free-tier limits change often. Check each provider's pricing page when you sign up.

## Project Structure

Built so far: `apps/web`, `apps/server`, `apps/worker`, `packages/shared`, `packages/db`, `packages/logger`, `packages/queue` and `tooling`. The MCP servers `web-reader`, `search` (Tavily) and `openstreetmap` are built. Discovery works; the investigation agent is next.

```
apps/
  web/              React app
  server/           Express API
  worker/           BullMQ worker, agent loop, tool gateway, MCP client
mcp-servers/
  web-reader/       Reads and cleans public web pages, respects robots.txt
  search/           Tavily web search
  openstreetmap/    Businesses from OpenStreetMap (only with your own Overpass instance)
packages/
  shared/           Zod schemas and shared types
  db/               Kysely types and migrations
  logger/           Shared logger with secret redaction
  queue/            Queue names, job data and the research queue producer
  secrets/          Encryption and storage of provider API keys
tooling/            Custom lint rules
```

## Roadmap

| Phase | Scope                                                                                                           | Status  |
| ----- | --------------------------------------------------------------------------------------------------------------- | ------- |
| 1     | Research Agent: discovery, investigation, fact verification, scoring, review screen, lead list, credit tracking | Started |
| 2     | Outreach drafts: cold email, LinkedIn note and follow-ups, with approval                                        | Planned |
| 3     | Sales pipeline, follow-up reminders, dashboard                                                                  | Planned |
| 4     | Reply analysis and suggested responses                                                                          | Planned |
| 5     | Proposal generation and PDF export                                                                              | Planned |
| 6     | Gmail sending, monitoring, deployment                                                                           | Planned |

## Getting Started

Requirements:

- Node.js 24+
- Docker Desktop with the `integration_application-postgres-1` (port 55432) and `integration_application-redis-1` (port 56379) containers. Start them with `docker start integration_application-postgres-1 integration_application-redis-1`.
- A `.env` file based on `.env.example`.
- API keys for Gemini, Google Places, Tavily and Hunter (all free tiers, once the agent is added)

First run:

```
npm install
npm run db:migrate
```

Start the app (API server on port 4000, research worker and web app together):

```
npm run dev
```

Then open http://localhost:5173 and add your provider keys in **Settings → Provider API keys**. They are encrypted with `APP_ENCRYPTION_KEY` from `.env` (create one with `npm run secrets:generate-key`). Keep a private backup of that value: if it is lost, saved keys cannot be decrypted and must be entered again. To look around without the backend, `npm run dev:demo` runs the web app on fictional demo data.

Preview which companies discovery would find, without starting a run (uses up to 3 Tavily credits, repeats within a day are free):

```
npm run discovery:preview -- --industry "Auto components" --area "Gurugram" --count 10
```

Research one company the way a run would (read, verify quotes, score) without saving it (uses 2 to 4 Gemini requests; page reads are free):

```
npm run agent:preview -- --website https://example.com/ --industry "Auto components" --area "Gurugram" --service erp-crm
```

Fill in contact routes (emails, phones, contact page, LinkedIn and WhatsApp links) for companies researched before outreach existed. It reads web pages only and uses no credits:

```
npm run channels:backfill
```

To search across India, set the area to **All India**: the run searches the industry's main hub cities (for example Pune, Chennai, Rajkot and Ludhiana for auto parts, or Tiruppur, Surat and Ludhiana for garments), about one Tavily credit per 5 companies.

Recalculate the decision-maker part of existing scores after a scoring change:

```
npm run scores:refresh
```

Outreach: open a kept lead, click **Draft first message** (1 Gemini request) to get an email, a LinkedIn note and a WhatsApp message based only on verified facts and your profile in Settings. Edit them, open the email in Gmail or the message in WhatsApp, send it yourself, then click **Mark as sent**. The lead moves to Contacted and follow-ups are scheduled on day 3, 7 and 14. Due follow-ups appear on the dashboard.

The Gemini model and request pace can be changed in `.env` with `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) and `GEMINI_REQUESTS_PER_MINUTE` (default 10). Free-tier limits differ per model and project; check yours on the rate-limit page in Google AI Studio.

Checks:

```
npm run typecheck
npm run lint
npm test
npm run build
```

## Development Rules

Coding standards, architecture rules and agent safety rules are in [CLAUDE.md](CLAUDE.md).
