import { Email } from "@/domain/value-objects/Email";
import { ERRORS } from "@/types/constant/errors";
import { AppError } from "@harmonia/shared";

describe("Email Value Object", () => {
  it("should create email when valid", () => {
    const email = Email.create("User@Example.COM ");
    expect(email.getValue()).toBe("user@example.com");
    expect(email.toString()).toBe("user@example.com");
  });

  it("should throw AppError when email is empty", () => {
    expect(() => Email.create("")).toThrow(new AppError(ERRORS.EMAIL_REQUIRED));
  });

  it("should throw AppError when email format is invalid", () => {
    expect(() => Email.create("invalid-email")).toThrow(new AppError(ERRORS.EMAIL_INVALID));
    expect(() => Email.create("invalid@domain")).toThrow(new AppError(ERRORS.EMAIL_INVALID));
    expect(() => Email.create("@nodomain.com")).toThrow(new AppError(ERRORS.EMAIL_INVALID));
  });

  it("should compare equality correctly", () => {
    const email1 = Email.create("test@example.com");
    const email2 = Email.create("TEST@example.com");
    const email3 = Email.create("other@example.com");

    expect(email1.equals(email2)).toBe(true);
    expect(email1.equals(email3)).toBe(false);
  });
});
