import type { Kysely } from "kysely";
import type { Migration } from "kysely/migration";
import { sql } from "kysely";

const PROVIDERS = sql.raw("'gemini', 'google-places', 'tavily', 'hunter'");

async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE profile (
      id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      full_name text NOT NULL,
      business_name text NOT NULL DEFAULT '',
      positioning text NOT NULL DEFAULT '',
      services text[] NOT NULL,
      portfolio_links text[] NOT NULL DEFAULT '{}',
      hunter_minimum_score integer NOT NULL CHECK (hunter_minimum_score BETWEEN 0 AND 100),
      default_company_count integer NOT NULL CHECK (default_company_count BETWEEN 1 AND 50),
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);

  await sql`
    CREATE TABLE api_keys (
      provider text PRIMARY KEY CHECK (provider IN (${PROVIDERS})),
      ciphertext bytea NOT NULL,
      iv bytea NOT NULL,
      auth_tag bytea NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);

  await sql`
    CREATE TABLE research_runs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      industry text NOT NULL,
      area text NOT NULL,
      service text NOT NULL,
      minimum_project_value_lakh integer NOT NULL CHECK (minimum_project_value_lakh > 0),
      company_count integer NOT NULL CHECK (company_count BETWEEN 1 AND 50),
      status text NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'running', 'completed', 'failed')),
      companies_processed integer NOT NULL DEFAULT 0 CHECK (companies_processed >= 0),
      error text,
      created_at timestamptz NOT NULL DEFAULT now(),
      started_at timestamptz,
      completed_at timestamptz
    )
  `.execute(db);
  await sql`CREATE INDEX research_runs_created_at_idx ON research_runs (created_at DESC)`.execute(
    db,
  );

  await sql`
    CREATE TABLE companies (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      research_run_id uuid NOT NULL REFERENCES research_runs (id) ON DELETE CASCADE,
      name text NOT NULL,
      website text NOT NULL,
      domain text NOT NULL UNIQUE,
      industry text NOT NULL,
      location text NOT NULL,
      size_label text,
      summary text NOT NULL,
      likely_need text NOT NULL,
      review_status text NOT NULL DEFAULT 'pending'
        CHECK (review_status IN ('pending', 'kept', 'rejected')),
      total_score integer NOT NULL CHECK (total_score BETWEEN 0 AND 100),
      researched_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX companies_review_status_score_idx ON companies (review_status, total_score DESC)`.execute(
    db,
  );
  await sql`CREATE INDEX companies_research_run_id_idx ON companies (research_run_id)`.execute(db);

  await sql`
    CREATE TABLE score_items (
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      category text NOT NULL CHECK (category IN (
        'businessRelevance', 'softwareRequirement', 'buyingSignals',
        'decisionMaker', 'budgetSuitability'
      )),
      points integer NOT NULL CHECK (points >= 0),
      reason text NOT NULL,
      PRIMARY KEY (company_id, category)
    )
  `.execute(db);

  await sql`
    CREATE TABLE page_captures (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      url text NOT NULL,
      content_hash text NOT NULL,
      content text,
      fetched_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX page_captures_fetched_at_idx ON page_captures (fetched_at)`.execute(db);

  await sql`
    CREATE TABLE evidence (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('fact', 'estimate', 'unknown')),
      statement text NOT NULL,
      source_url text,
      quote text,
      verified boolean NOT NULL DEFAULT false,
      page_capture_id uuid REFERENCES page_captures (id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (NOT verified OR (kind = 'fact' AND source_url IS NOT NULL AND quote IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX evidence_company_id_idx ON evidence (company_id)`.execute(db);
  await sql`CREATE INDEX evidence_page_capture_id_idx ON evidence (page_capture_id)`.execute(db);

  await sql`
    CREATE TABLE contacts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      name text NOT NULL,
      title text NOT NULL,
      email text,
      email_source text CHECK (email_source IN ('website', 'hunter')),
      linkedin_url text,
      source_url text,
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((email IS NULL) = (email_source IS NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX contacts_company_id_idx ON contacts (company_id)`.execute(db);

  await sql`
    CREATE TABLE tool_calls (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      provider text NOT NULL CHECK (provider IN (${PROVIDERS})),
      tool text NOT NULL,
      research_run_id uuid REFERENCES research_runs (id) ON DELETE SET NULL,
      company_id uuid REFERENCES companies (id) ON DELETE SET NULL,
      credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0),
      outcome text NOT NULL CHECK (outcome IN ('success', 'failure', 'cached', 'blocked')),
      duration_ms integer NOT NULL CHECK (duration_ms >= 0),
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX tool_calls_provider_created_at_idx ON tool_calls (provider, created_at)`.execute(
    db,
  );
}

async function down(db: Kysely<unknown>): Promise<void> {
  await sql`
    DROP TABLE tool_calls, contacts, evidence, page_captures, score_items,
      companies, research_runs, api_keys, profile
  `.execute(db);
}

export const initialSchema: Migration = { up, down };
