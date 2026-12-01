import { describe, expect, it } from "vitest";
import { sampleFindings } from "../../test/findings.ts";
import { useTestInfrastructure } from "../../test/infrastructure.ts";
import { savePageCapture } from "../../tools/tool-records.ts";
import type { PageText } from "./fact-verification.ts";
import { appearsIn, checkFindings, loadPageTexts } from "./fact-verification.ts";

const infrastructure = useTestInfrastructure("caa-test-verification");

const ABOUT = "https://northwind.example/about";
const TEAM = "https://northwind.example/team";

const aboutText =
  "Founded in 1998.\nWe operate our two\n  plants in Manesar and supply “Tier-1” OEMs.";

const pages: PageText[] = [
  { url: ABOUT, captureId: "capture-about", text: aboutText, emails: [] },
  {
    url: TEAM,
    captureId: "capture-team",
    text: "Mrs. Asha Rao\nManaging Director\nWrite to asha.rao@northwind.example",
    emails: ["info@northwind.example"],
  },
];

function fact(quote: string, sourceUrl = ABOUT) {
  return { statement: "A fact", quote, sourceUrl, supports: "softwareRequirement" as const };
}

function contact(name: string, email: string | null, sourceUrl = TEAM) {
  return { name, title: "Managing Director", email, sourceUrl };
}

function foundContact(email: string | null) {
  return {
    name: "Asha Rao",
    title: "Managing Director",
    email,
    emailSource: email === null ? null : "website",
    linkedinUrl: null,
    sourceUrl: TEAM,
  };
}

describe("quote matching", () => {
  it.each([
    ["our two plants in Manesar", true],
    ["OUR TWO PLANTS  in manesar", true],
    ['supply "Tier-1" OEMs', true],
    ["our three plants in Manesar", false],
    ["Manesar", false],
  ])("finds %s in the page: %s", (quote, expected) => {
    expect(appearsIn(quote, aboutText)).toBe(expected);
  });
});

describe("fact verification", () => {
  it("verifies facts whose quote is on the cited page", () => {
    const { facts } = checkFindings(
      sampleFindings({
        facts: [
          fact("our two plants in Manesar"),
          fact("our two plants in Manesar", TEAM),
          fact("we use SAP for production"),
          fact("our two plants in Manesar", "https://elsewhere.example/about"),
          fact("our two plants in Manesar", `${ABOUT}/#plants`),
        ],
      }),
      pages,
    );

    expect(facts.map((checked) => [checked.verified, checked.pageCaptureId])).toEqual([
      [true, "capture-about"],
      [false, "capture-team"],
      [false, "capture-about"],
      [false, null],
      [true, "capture-about"],
    ]);
  });

  it("keeps only contacts named on the cited page, with emails published there", () => {
    const { contacts } = checkFindings(
      sampleFindings({
        contacts: [
          contact("Asha Rao", "asha.rao@northwind.example"),
          contact("Ravi Mehta", null),
          contact("Asha Rao", "info@northwind.example", ABOUT),
          contact(" Asha Rao ", "asha@guessed.example"),
          contact("Asha Rao", "INFO@northwind.example"),
          contact("Mrs. Asha Rao", null),
          contact("Mrs.Asha Rao", null),
        ],
      }),
      pages,
    );

    expect(contacts).toEqual([
      foundContact("asha.rao@northwind.example"),
      foundContact(null),
      foundContact("info@northwind.example"),
      foundContact(null),
      foundContact(null),
    ]);
  });

  it("loads the captured text of the pages that were read", async () => {
    const aboutId = await savePageCapture(infrastructure.db, {
      url: ABOUT,
      contentHash: "a".repeat(64),
      content: "About text",
    });
    const clearedId = await savePageCapture(infrastructure.db, {
      url: TEAM,
      contentHash: "b".repeat(64),
      content: "Team text",
    });
    await infrastructure.db
      .updateTable("pageCaptures")
      .set({ content: null })
      .where("id", "=", clearedId)
      .execute();

    const loaded = await loadPageTexts(infrastructure.db, [
      {
        url: ABOUT,
        captureId: aboutId,
        emails: ["a@northwind.example"],
        phones: [],
        profileLinks: [],
      },
      { url: TEAM, captureId: clearedId, emails: [], phones: [], profileLinks: [] },
      {
        url: "https://northwind.example/",
        captureId: null,
        emails: [],
        phones: [],
        profileLinks: [],
      },
    ]);

    expect(loaded).toEqual([
      { url: ABOUT, captureId: aboutId, text: "About text", emails: ["a@northwind.example"] },
    ]);
  });
});
