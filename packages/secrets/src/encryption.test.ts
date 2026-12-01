import { describe, expect, it } from "vitest";
import {
  EncryptionKeyError,
  decryptSecret,
  encryptSecret,
  generateEncryptionKey,
  parseEncryptionKey,
} from "./encryption.ts";

const key = parseEncryptionKey(generateEncryptionKey());

describe("encryption", () => {
  it("decrypts what it encrypted", () => {
    const secret = encryptSecret("tvly-example-key", key, "tavily");

    expect(secret.ciphertext.toString("utf8")).not.toContain("tvly-example-key");
    expect(decryptSecret(secret, key, "tavily")).toBe("tvly-example-key");
  });

  it("uses a fresh IV every time", () => {
    const first = encryptSecret("same", key, "tavily");
    const second = encryptSecret("same", key, "tavily");

    expect(first.iv.equals(second.iv)).toBe(false);
    expect(first.ciphertext.equals(second.ciphertext)).toBe(false);
  });

  it("refuses a secret moved to another provider", () => {
    const secret = encryptSecret("tvly-example-key", key, "tavily");

    expect(() => decryptSecret(secret, key, "hunter")).toThrow();
  });

  it("refuses a tampered secret", () => {
    const secret = encryptSecret("tvly-example-key", key, "tavily");
    const tampered = { ...secret, ciphertext: Buffer.from(secret.ciphertext) };
    tampered.ciphertext[0] = (tampered.ciphertext[0] ?? 0) ^ 1;

    expect(() => decryptSecret(tampered, key, "tavily")).toThrow();
  });

  it("refuses a different master key", () => {
    const secret = encryptSecret("tvly-example-key", key, "tavily");
    const otherKey = parseEncryptionKey(generateEncryptionKey());

    expect(() => decryptSecret(secret, otherKey, "tavily")).toThrow();
  });

  it("rejects a master key of the wrong length", () => {
    expect(() => parseEncryptionKey(Buffer.from("short").toString("base64"))).toThrow(
      EncryptionKeyError,
    );
  });
});
