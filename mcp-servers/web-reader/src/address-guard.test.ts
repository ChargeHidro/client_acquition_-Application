import { describe, expect, it } from "vitest";
import { isPublicAddress } from "./address-guard.ts";

describe("isPublicAddress", () => {
  it.each(["8.8.8.8", "1.1.1.1", "103.21.244.1", "2606:4700:4700::1111"])(
    "allows the public address %s",
    (address) => {
      expect(isPublicAddress(address)).toBe(true);
    },
  );

  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.20.0.5",
    "192.168.1.10",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "::ffff:7f00:1",
  ])("refuses the non-public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it("refuses text that is not an IP address", () => {
    expect(isPublicAddress("localhost")).toBe(false);
  });
});
