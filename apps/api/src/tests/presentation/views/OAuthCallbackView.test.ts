import { getOAuthCallbackHTML } from "@/presentation/views/oauth-callback";
import { OAuthMethod } from "@harmonia/shared";

describe("OAuthCallbackView", () => {
  it("should generate HTML for successful authentication", () => {
    const html = getOAuthCallbackHTML(
      {
        success: true,
        token: "jwt-123",
        user: { id: "1", name: "User", email: "user@test.com" },
        method: OAuthMethod.login,
        isPasswordSetupRequired: false,
      },
      "https://example.com/app",
    );

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("oauth-success");
    expect(html).toContain("jwt-123");
    expect(html).toContain("https://example.com/app");
  });

  it("should generate HTML for error authentication and default targetOrigin to *", () => {
    const html = getOAuthCallbackHTML({
      success: false,
      error: "Access denied",
    });

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("oauth-error");
    expect(html).toContain("Access denied");
    expect(html).toContain("const targetOrigin = '*';");
  });
});
