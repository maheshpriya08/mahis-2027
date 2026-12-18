import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken } from "./crypto";

describe("Google Drive token encryption", () => {
  it("encrypts and decrypts OAuth tokens round-trip using 32-byte hex key", () => {
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    const sampleToken = "ya29.a0AfH6SM-test-token-value";
    const encrypted = encryptToken(sampleToken);
    expect(encrypted).not.toBe(sampleToken);
    expect(encrypted.split(":")).toHaveLength(3);
    expect(decryptToken(encrypted)).toBe(sampleToken);
  });

  it("throws on malformed encrypted payload", () => {
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    expect(() => decryptToken("invalid-payload")).toThrow();
  });
});
