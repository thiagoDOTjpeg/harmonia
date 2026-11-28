import { AESTokenEncrypter } from "@/infrastructure/crypto/AESTokenEncrypter";
import { BcryptPasswordHasher } from "@/infrastructure/crypto/BcryptPasswordHasher";
import { CryptoCodeGenerator } from "@/infrastructure/crypto/CryptoCodeGenerator";
import { JwtTokenManager } from "@/infrastructure/crypto/JwtTokenManager";
import { InvalidCredentialsError } from "@harmonia/shared";
import { randomBytes } from "node:crypto";

describe("Crypto Infrastructure", () => {
  describe("AESTokenEncrypter", () => {
    const valid32ByteKey = randomBytes(32).toString("base64");

    it("should encrypt and decrypt token correctly", () => {
      const encrypter = new AESTokenEncrypter(valid32ByteKey);
      const originalToken = "my-super-secret-oauth-refresh-token-12345";

      const encrypted = encrypter.encrypt(originalToken);
      expect(encrypted.cipherText).toBeDefined();
      expect(encrypted.iv).toBeDefined();
      expect(encrypted.tag).toBeDefined();

      const decrypted = encrypter.decrypt(encrypted.iv, encrypted.cipherText, encrypted.tag);
      expect(decrypted).toBe(originalToken);
    });

    it("should throw error when encryption key is not 32 bytes", () => {
      const invalidKey = Buffer.from("short-key").toString("base64");
      expect(() => new AESTokenEncrypter(invalidKey)).toThrow("Key de encriptação inválida");
    });

    it("should throw error when decrypting with tampered data", () => {
      const encrypter = new AESTokenEncrypter(valid32ByteKey);
      const encrypted = encrypter.encrypt("secret");

      expect(() =>
        encrypter.decrypt(encrypted.iv, "tampered-ciphertext", encrypted.tag),
      ).toThrow("Erro ao decriptar os tokens de acesso");
    });
  });

  describe("BcryptPasswordHasher", () => {
    it("should hash and verify passwords", async () => {
      const hasher = new BcryptPasswordHasher();
      const password = "mySecurePassword123!";

      const hash = await hasher.hash(password);
      expect(hash).toBeDefined();
      expect(hash).not.toBe(password);

      const isValid = await hasher.verify(password, hash);
      expect(isValid).toBe(true);

      const isInvalid = await hasher.verify("wrongPassword", hash);
      expect(isInvalid).toBe(false);
    });
  });

  describe("CryptoCodeGenerator", () => {
    it("should generate random base64url state string", () => {
      const generator = new CryptoCodeGenerator();
      const state1 = generator.generateState();
      const state2 = generator.generateState();

      expect(state1).toBeDefined();
      expect(typeof state1).toBe("string");
      expect(state1.length).toBeGreaterThan(20);
      expect(state1).not.toBe(state2);
    });

    it("should generate 6-digit reset password code", () => {
      const generator = new CryptoCodeGenerator();
      const code = generator.generateResetPasswordCode();

      expect(code).toMatch(/^\d{6}$/);
    });
  });

  describe("JwtTokenManager", () => {
    it("should sign and decode JWT tokens", () => {
      const tokenManager = new JwtTokenManager();
      const payload = { sub: "user-123", email: "user@example.com" };

      const token = tokenManager.sign(payload);
      expect(typeof token).toBe("string");

      const decoded = tokenManager.decode(token);
      expect(decoded.token.sub).toBe("user-123");
    });

    it("should throw InvalidCredentialsError when token is invalid", () => {
      const tokenManager = new JwtTokenManager();
      expect(() => tokenManager.decode("invalid.token.string")).toThrow();
    });

    it("should throw InvalidCredentialsError when payload has no sub", () => {
      const tokenManager = new JwtTokenManager();
      const tokenWithoutSub = tokenManager.sign({ data: "no-sub" });

      expect(() => tokenManager.decode(tokenWithoutSub)).toThrow(InvalidCredentialsError);
    });
  });
});
