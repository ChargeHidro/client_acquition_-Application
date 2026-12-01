import { describe, expect, it } from "vitest";
import { channelsFrom } from "./contact-channels.ts";
import type { PageRecord } from "./site-reader.ts";

const HOME = "https://northwind.example/";
const CONTACT = "https://northwind.example/contact-us";

function record(url: string, details: Partial<PageRecord> = {}): PageRecord {
  return { url, captureId: null, emails: [], phones: [], profileLinks: [], ...details };
}

describe("contact channels", () => {
  it("collects published contact routes with the page they came from", () => {
    const channels = channelsFrom([
      record(HOME, {
        emails: ["info@northwind.example"],
        profileLinks: [
          "https://www.linkedin.com/company/northwind/",
          "https://www.linkedin.com/in/asha-rao/",
          "https://wa.me/919811012345",
        ],
      }),
      record(CONTACT, {
        emails: ["info@northwind.example", "sales@northwind.example"],
        phones: ["+911244567890"],
      }),
    ]);

    expect(channels).toEqual([
      { kind: "contact-page", value: CONTACT, sourceUrl: CONTACT },
      { kind: "email", value: "info@northwind.example", sourceUrl: HOME },
      { kind: "linkedin", value: "https://www.linkedin.com/company/northwind/", sourceUrl: HOME },
      { kind: "whatsapp", value: "https://wa.me/919811012345", sourceUrl: HOME },
      { kind: "email", value: "sales@northwind.example", sourceUrl: CONTACT },
      { kind: "phone", value: "+911244567890", sourceUrl: CONTACT },
    ]);
  });

  it("keeps at most five routes of each kind", () => {
    const phones = Array.from({ length: 8 }, (_unused, index) => `+91981101234${String(index)}`);

    expect(channelsFrom([record(HOME, { phones })])).toHaveLength(5);
  });
});
