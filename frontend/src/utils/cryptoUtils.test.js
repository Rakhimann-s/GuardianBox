import { describe, it, expect } from "vitest";

import {
  generateKey,
  encryptText,
  decryptText,
  encryptFile,
  decryptFile,
} from "./cryptoUtils";

describe("GuardianBox Crypto Tests", () => {

  it("should generate a secure encryption key", () => {
    const key = generateKey();

    expect(typeof key).toBe("string");
    expect(key.length).toBeGreaterThan(0);
  });

  it("should encrypt and decrypt text correctly", async () => {
    const originalText = "Hello GuardianBox";

    const key = generateKey();

    const encrypted = await encryptText(
      originalText,
      key
    );

    const decrypted = await decryptText(
      encrypted.ciphertext,
      encrypted.iv,
      key
    );

    expect(decrypted).toBe(originalText);
  });

  it("should encrypt and decrypt a file correctly", async () => {
    const originalFile = new File(
      ["GuardianBox Test File"],
      "test.txt",
      { type: "text/plain" }
    );

    const key = generateKey();

    const encrypted = await encryptFile(
      originalFile,
      key
    );

    const decrypted = await decryptFile(
      encrypted.ciphertext,
      encrypted.iv,
      key,
      originalFile.type
    );

    expect(await decrypted.text()).toBe(
      "GuardianBox Test File"
    );
  });

  it("should reject an incorrect encryption key", async () => {
    const originalText = "Secure GuardianBox";

    const correctKey = generateKey();
    const wrongKey = generateKey();

    const encrypted = await encryptText(
      originalText,
      correctKey
    );

    await expect(
      decryptText(
        encrypted.ciphertext,
        encrypted.iv,
        wrongKey
      )
    ).rejects.toThrow();
  });

});