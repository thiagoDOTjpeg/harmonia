import { ICodeExchanger } from "@/application/ports/oauth/ICodeExchanger";
import { ConnectServiceUseCase } from "@/application/use_cases/auth/ConnectServiceUseCase";
import { LoginWithOAuthUseCase } from "@/application/use_cases/auth/LoginWithOAuthUseCase";
import { RegisterWithOAuthUseCase } from "@/application/use_cases/auth/RegisterWithOAuthUseCase";
import { GoogleOAuthCallbackStrategy } from "@/infrastructure/adapter/oauth/strategy/GoogleOAuthCallbackStrategy";
import {
  AuthResponseBuilder,
  GoogleOAuthResultBuilder,
  OAuthStateBuilder,
} from "@/tests/builders";
import { GoogleOAuthResult } from "@/types/oauth/results";
import { AuthResponse, OAuthMethod, ServiceProvider } from "@harmonia/shared";

describe("GoogleOAuthCallbackStrategy", () => {
  let strategy: GoogleOAuthCallbackStrategy;
  let mockGoogleClient: jest.Mocked<ICodeExchanger<GoogleOAuthResult>>;
  let mockRegisterUseCase: jest.Mocked<RegisterWithOAuthUseCase>;
  let mockLoginUseCase: jest.Mocked<LoginWithOAuthUseCase>;
  let mockConnectUseCase: jest.Mocked<ConnectServiceUseCase>;

  const exchangeResult: GoogleOAuthResult = new GoogleOAuthResultBuilder()
    .withAccessToken("google-access-123")
    .withRefreshToken("google-refresh-123")
    .withExpiresIn(3600)
    .withSub("google-sub-123")
    .withEmail("user@example.com")
    .withName("Google User")
    .withYoutubeChannelId("yt-channel-123")
    .build();

  const mockAuthResponse: AuthResponse = new AuthResponseBuilder()
    .withToken("jwt-123")
    .withPasswordSetupRequired(false)
    .withUser({
      id: "user-1",
      email: "user@example.com",
      name: "Google User",
    })
    .withMethod(OAuthMethod.login)
    .withReturnTo("/dashboard")
    .build();

  beforeEach(() => {
    jest.clearAllMocks();

    mockGoogleClient = {
      exchangeCode: jest.fn().mockResolvedValue(exchangeResult),
    };
    mockRegisterUseCase = {
      execute: jest.fn().mockResolvedValue({
        ...mockAuthResponse,
        method: OAuthMethod.register,
        isPasswordSetupRequired: true,
      }),
    } as unknown as jest.Mocked<RegisterWithOAuthUseCase>;
    mockLoginUseCase = {
      execute: jest.fn().mockResolvedValue(mockAuthResponse),
    } as unknown as jest.Mocked<LoginWithOAuthUseCase>;
    mockConnectUseCase = {
      execute: jest.fn().mockResolvedValue({
        ...mockAuthResponse,
        method: OAuthMethod.connect,
      }),
    } as unknown as jest.Mocked<ConnectServiceUseCase>;

    strategy = new GoogleOAuthCallbackStrategy(
      mockGoogleClient,
      mockRegisterUseCase,
      mockLoginUseCase,
      mockConnectUseCase,
    );
  });

  it("should normalize Google data and delegate to RegisterWithOAuthUseCase when method is register", async () => {
    const state = new OAuthStateBuilder().asRegister().withReturnTo("/dashboard").build();
    const result = await strategy.processCallback("code-123", state);

    expect(mockGoogleClient.exchangeCode).toHaveBeenCalledWith("code-123");
    expect(mockRegisterUseCase.execute).toHaveBeenCalledWith({
      provider: ServiceProvider.GOOGLE,
      providerAccountId: "google-sub-123",
      email: "user@example.com",
      name: "Google User",
      accessToken: "google-access-123",
      refreshToken: "google-refresh-123",
      expiresIn: 3600,
      scopes: expect.stringContaining("youtube.readonly"),
      metadata: { youtubeChannelId: "yt-channel-123" },
      returnTo: "/dashboard",
    });
    expect(result.method).toBe(OAuthMethod.register);
  });

  it("should normalize Google data and delegate to LoginWithOAuthUseCase when method is login", async () => {
    const state = new OAuthStateBuilder().asLogin().withReturnTo("/dashboard").build();
    const result = await strategy.processCallback("code-123", state);

    expect(mockGoogleClient.exchangeCode).toHaveBeenCalledWith("code-123");
    expect(mockLoginUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: ServiceProvider.GOOGLE,
        providerAccountId: "google-sub-123",
        email: "user@example.com",
      }),
    );
    expect(result.method).toBe(OAuthMethod.login);
  });

  it("should normalize Google data and delegate to ConnectServiceUseCase when method is connect", async () => {
    const state = new OAuthStateBuilder().asConnect().withReturnTo("/settings").build();
    const result = await strategy.processCallback("code-123", state, "logged-user-123");

    expect(mockGoogleClient.exchangeCode).toHaveBeenCalledWith("code-123");
    expect(mockConnectUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: ServiceProvider.GOOGLE,
        providerAccountId: "google-sub-123",
        loggedUserId: "logged-user-123",
        returnTo: "/settings",
      }),
    );
    expect(result.method).toBe(OAuthMethod.connect);
  });
});
