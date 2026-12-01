import { createDatabase } from "@caa/db";
import { channelKindSchema, contactSchema, leadScoreSchema, totalScore } from "@caa/shared";
import { loadConfig } from "./config.ts";
import { decisionMakerScore } from "./research/investigation/lead-scoring.ts";

const foundContactSchema = contactSchema.omit({ id: true });

const config = loadConfig(process.env);
const db = createDatabase(config.databaseUrl);

try {
  const companies = await db.selectFrom("companies").select(["id", "name", "totalScore"]).execute();
  for (const company of companies) {
    const [contacts, channels, items] = await Promise.all([
      db
        .selectFrom("contacts")
        .select(["name", "title", "email", "emailSource", "linkedinUrl", "sourceUrl"])
        .where("companyId", "=", company.id)
        .execute(),
      db
        .selectFrom("companyChannels")
        .select(["kind", "value"])
        .where("companyId", "=", company.id)
        .execute(),
      db
        .selectFrom("scoreItems")
        .select(["category", "points", "reason"])
        .where("companyId", "=", company.id)
        .execute(),
    ]);
    const decisionMaker = decisionMakerScore({
      contacts: contacts.map((contact) => foundContactSchema.parse(contact)),
      channels: channels.map((channel) => ({
        kind: channelKindSchema.parse(channel.kind),
        value: channel.value,
      })),
    });
    const score = leadScoreSchema.parse(
      items.map((item) => (item.category === decisionMaker.category ? decisionMaker : item)),
    );
    const total = totalScore(score);
    if (total === company.totalScore) continue;
    await db.transaction().execute(async (trx) => {
      await trx
        .updateTable("scoreItems")
        .set({ points: decisionMaker.points, reason: decisionMaker.reason })
        .where("companyId", "=", company.id)
        .where("category", "=", decisionMaker.category)
        .execute();
      await trx
        .updateTable("companies")
        .set({ totalScore: total })
        .where("id", "=", company.id)
        .execute();
    });
    process.stdout.write(`${company.name}: ${String(company.totalScore)} -> ${String(total)}\n`);
  }
} finally {
  await db.destroy();
}
