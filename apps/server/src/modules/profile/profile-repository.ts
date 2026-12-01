import type { Database, ProfileRow } from "@caa/db";
import type { Profile } from "@caa/shared";
import { profileSchema } from "@caa/shared";
import type { Kysely } from "kysely";
import { sql } from "kysely";

function toProfile(row: ProfileRow): Profile {
  return profileSchema.parse({
    fullName: row.fullName,
    businessName: row.businessName,
    positioning: row.positioning,
    offer: row.offer,
    services: row.services,
    portfolioLinks: row.portfolioLinks,
    hunterMinimumScore: row.hunterMinimumScore,
    defaultCompanyCount: row.defaultCompanyCount,
  });
}

export async function findProfile(db: Kysely<Database>): Promise<Profile | null> {
  const row = await db.selectFrom("profile").selectAll().executeTakeFirst();
  return row ? toProfile(row) : null;
}

export async function saveProfile(db: Kysely<Database>, profile: Profile): Promise<Profile> {
  const row = await db
    .insertInto("profile")
    .values(profile)
    .onConflict((conflict) =>
      conflict.column("id").doUpdateSet({ ...profile, updatedAt: sql<Date>`now()` }),
    )
    .returningAll()
    .executeTakeFirstOrThrow();
  return toProfile(row);
}
