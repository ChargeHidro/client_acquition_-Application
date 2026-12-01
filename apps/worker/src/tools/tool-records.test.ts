import { sql } from "kysely";
import { describe, expect, it } from "vitest";
import { useTestInfrastructure } from "../test/infrastructure.ts";
import { clearOldPageContent, savePageCapture } from "./tool-records.ts";

const infrastructure = useTestInfrastructure("caa-test-records");

const capture = {
  url: "https://northwind.example/about",
  contentHash: "a".repeat(64),
  content: "We run two plants.",
};

describe("page captures", () => {
  it("saves the same page content only once", async () => {
    const first = await savePageCapture(infrastructure.db, capture);
    const second = await savePageCapture(infrastructure.db, capture);
    const changed = await savePageCapture(infrastructure.db, {
      ...capture,
      contentHash: "b".repeat(64),
    });

    expect(second).toBe(first);
    expect(changed).not.toBe(first);
  });

  it("clears page text older than the retention period but keeps the record", async () => {
    const oldId = await savePageCapture(infrastructure.db, capture);
    const recentId = await savePageCapture(infrastructure.db, {
      ...capture,
      url: "https://northwind.example/careers",
    });
    await infrastructure.db
      .updateTable("pageCaptures")
      .set({ fetchedAt: sql<Date>`now() - interval '31 days'` })
      .where("id", "=", oldId)
      .execute();

    const cleared = await clearOldPageContent(infrastructure.db, 30);
    const rows = await infrastructure.db
      .selectFrom("pageCaptures")
      .select(["id", "content", "contentHash"])
      .orderBy("url")
      .execute();

    expect(cleared).toBe(1);
    expect(rows).toEqual([
      { id: oldId, content: null, contentHash: capture.contentHash },
      { id: recentId, content: capture.content, contentHash: capture.contentHash },
    ]);
  });
});
