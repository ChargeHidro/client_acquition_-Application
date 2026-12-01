import type { CompanyChannel } from "@caa/shared";
import { describe, expect, it } from "vitest";
import {
  emailAddresses,
  formatPhone,
  gmailComposeUrl,
  whatsappNumbers,
  whatsappUrl,
} from "./send-links.ts";

function channel(kind: CompanyChannel["kind"], value: string): CompanyChannel {
  return { id: value, kind, value, sourceUrl: "https://northwind.example/contact" };
}

describe("send links", () => {
  it("opens a filled-in Gmail message", () => {
    const url = new URL(
      gmailComposeUrl({
        to: "md@northwind.example",
        subject: "Hello & welcome",
        body: "Line 1\nLine 2",
      }),
    );

    expect(url.origin + url.pathname).toBe("https://mail.google.com/mail/");
    expect(url.searchParams.get("view")).toBe("cm");
    expect(url.searchParams.get("to")).toBe("md@northwind.example");
    expect(url.searchParams.get("su")).toBe("Hello & welcome");
    expect(url.searchParams.get("body")).toBe("Line 1\nLine 2");
  });

  it("finds WhatsApp numbers from mobiles and WhatsApp links, not landlines", () => {
    expect(
      whatsappNumbers([
        channel("phone", "+919811012345"),
        channel("phone", "+911244567890"),
        channel("whatsapp", "https://wa.me/919876543210?text=Hi"),
        channel("whatsapp", "https://wa.me/+919818998566"),
        channel("whatsapp", "https://api.whatsapp.com/send?phone=919811012345"),
        channel("email", "info@northwind.example"),
      ]),
    ).toEqual(["919811012345", "919876543210", "919818998566"]);
  });

  it("builds a WhatsApp link with the message", () => {
    expect(whatsappUrl("919811012345", "Hello Asha")).toBe(
      "https://wa.me/919811012345?text=Hello+Asha",
    );
  });

  it("formats mobile numbers for reading", () => {
    expect(formatPhone("+919811012345")).toBe("+91 98110 12345");
    expect(formatPhone("+911244567890")).toBe("+911244567890");
  });

  it("puts the decision-maker's email before general addresses", () => {
    expect(
      emailAddresses(
        [channel("email", "info@northwind.example"), channel("email", "md@northwind.example")],
        ["md@northwind.example"],
      ),
    ).toEqual(["md@northwind.example", "info@northwind.example"]);
  });
});
