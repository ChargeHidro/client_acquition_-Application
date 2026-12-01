import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Migration } from "kysely/migration";

async function up(db: Kysely<unknown>): Promise<void> {
  await sql`
    CREATE TABLE company_channels (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('email', 'phone', 'whatsapp', 'linkedin', 'contact-page')),
      value text NOT NULL,
      source_url text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      UNIQUE (company_id, kind, value)
    )
  `.execute(db);

  await sql`
    ALTER TABLE companies
      ADD COLUMN pipeline_stage text NOT NULL DEFAULT 'new' CHECK (pipeline_stage IN (
        'new', 'contacted', 'replied', 'meeting', 'proposal', 'won', 'lost'
      )),
      ADD COLUMN next_follow_up_at timestamptz,
      ADD COLUMN draft_status text NOT NULL DEFAULT 'idle'
        CHECK (draft_status IN ('idle', 'drafting', 'failed')),
      ADD COLUMN draft_error text
  `.execute(db);
  await sql`CREATE INDEX companies_next_follow_up_at_idx ON companies (next_follow_up_at)`.execute(
    db,
  );

  await sql`
    CREATE TABLE lead_activities (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('note', 'stage-changed', 'message-sent', 'drafts-created')),
      body text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `.execute(db);
  await sql`CREATE INDEX lead_activities_company_id_idx ON lead_activities (company_id)`.execute(
    db,
  );

  await sql`
    CREATE TABLE outreach_drafts (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies (id) ON DELETE CASCADE,
      step integer NOT NULL CHECK (step BETWEEN 0 AND 3),
      channel text NOT NULL CHECK (channel IN ('email', 'linkedin', 'whatsapp')),
      subject text,
      body text NOT NULL,
      status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
      sent_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((status = 'sent') = (sent_at IS NOT NULL)),
      CHECK ((channel = 'email') = (subject IS NOT NULL))
    )
  `.execute(db);
  await sql`CREATE INDEX outreach_drafts_company_id_idx ON outreach_drafts (company_id)`.execute(
    db,
  );
}

async function down(db: Kysely<unknown>): Promise<void> {
  await sql`DROP TABLE outreach_drafts`.execute(db);
  await sql`DROP TABLE lead_activities`.execute(db);
  await sql`DROP INDEX companies_next_follow_up_at_idx`.execute(db);
  await sql`
    ALTER TABLE companies
      DROP COLUMN draft_error,
      DROP COLUMN draft_status,
      DROP COLUMN next_follow_up_at,
      DROP COLUMN pipeline_stage
  `.execute(db);
  await sql`DROP TABLE company_channels`.execute(db);
}

export const outreach: Migration = { up, down };
