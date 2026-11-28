import { IClock } from "@/application/ports/clock/IClock";
import { IEncryptor } from "@/application/ports/crypto/IEncryptor";
import { ITokenManager } from "@/application/ports/crypto/ITokenManager";
import { ITokenSerializer } from "@/application/ports/serializer/ITokenSerializer";
import { IServiceConnectionRepository } from "@/application/repositories/IServiceConnectionRepository";
import { IUserRepository } from "@/application/repositories/IUserRepository";
import { LoginWithOAuthUseCase } from "@/application/use_cases/auth/LoginWithOAuthUseCase";
import {
  AuthResponseBuilder,
  OAuthNormalizedDataBuilder,
  ServiceConnectionBuilder,
  UserBuilder,
} from "@/tests/builders";
import { createMockTokenManager } from "@/tests/factories/MockTokenManager";
import { createMockUserRepository } from "@/tests/factories/MockUserRepositoryFactory";
import { ERRORS } from "@/types/constant/errors";
import { TokenEncrypted } from "@/types/encrypter";
import { OAuthNormalizedData } from "@/types/oauth/callback";
import {
  InvalidCredentialsError,
  NotFoundError,
  OAuthMethod,
  ServiceProvider,
} from "@harmonia/shared";

describe("LoginWithOAuthUseCase", () => {
  let useCase: LoginWithOAuthUseCase;
  let mockUserRepository: jest.Mocked<IUserRepository>;
  let mockServiceConnectionRepository: jest.Mocked<IServiceConnectionRepository>;
  let mockTokenManager: jest.Mocked<ITokenManager>;
  let mockClock: jest.Mocked<IClock>;
  let mockEncryptor: jest.Mocked<IEncryptor>;
  let mockSerializer: jest.Mocked<ITokenSerializer<TokenEncrypted>>;

  const fixedNow = new Date("2026-01-01T12:00:00.000Z");

  const validInput: OAuthNormalizedData = new OAuthNormalizedDataBuilder()
    .asGoogle()
    .withProviderAccountId("google-sub-123")
    .withEmail("user@example.com")
    .withName("Test User")
    .withAccessToken("access-token-123")
    .withRefreshToken("refresh-token-123")
    .withExpiresIn(3600)
    .withScopes("openid email profile")
    .withMetadata({ youtubeChannelId: "yt-123" })
    .withReturnTo("/dashboard")
    .build();

  beforeEach(() => {
    jest.clearAllMocks();

    mockUserRepository = createMockUserRepository();
    mockServiceConnectionRepository = {
      findByEmail: jest.fn(),
      findByEmailAndServiceProvider: jest.fn(),
      findByService: jest.fn(),
      findByServiceId: jest.fn(),
      findAllByUserId: jest.fn(),
      findById: jest.fn(),
      delete: jest.fn(),
      createServiceConnection: jest.fn(),
      updateServiceConnection: jest.fn(),
    };
    mockTokenManager = createMockTokenManager();
    mockClock = {
      now: jest.fn().mockReturnValue(fixedNow),
    };
    mockEncryptor = {
      encrypt: jest.fn().mockImplementation((val: string) => ({
        iv: "iv",
        cipherText: `enc:${val}`,
        tag: "tag",
      })),
      decrypt: jest.fn(),
    };
    mockSerializer = {
      serialize: jest
        .fn()
        .mockImplementation((data: TokenEncrypted) => `ser:${data.cipherText}`),
      deserialize: jest.fn(),
    };

    useCase = new LoginWithOAuthUseCase(
      mockUserRepository,
      mockServiceConnectionRepository,
      mockTokenManager,
      mockClock,
      mockEncryptor,
      mockSerializer,
    );
  });

  it("should login and create service connection when none exists", async () => {
    const user = new UserBuilder().withEmail("user@example.com").build();
    const createdConn = new ServiceConnectionBuilder()
      .withId("conn-1")
      .withUserId(user.id)
      .asGoogle()
      .withProviderAccountId(validInput.providerAccountId)
      .withEmail(user.email)
      .withAccessToken("ser:enc:access-token-123")
      .withExpiresAt(fixedNow)
      .withScopes(validInput.scopes)
      .withMetadata(null)
      .withCreatedAt(fixedNow)
      .withUpdatedAt(fixedNow)
      .withRefreshToken("ser:enc:refresh-token-123")
      .build();

    mockUserRepository.findByEmail.mockResolvedValue(user);
    mockServiceConnectionRepository.findByServiceId.mockResolvedValue(null);
    mockServiceConnectionRepository.createServiceConnection.mockResolvedValue(createdConn);
    mockTokenManager.sign.mockReturnValue("jwt-token-123");

    const result = await useCase.execute(validInput);

    expect(mockServiceConnectionRepository.createServiceConnection).toHaveBeenCalledTimes(1);
    expect(mockServiceConnectionRepository.updateServiceConnection).not.toHaveBeenCalled();
    expect(result).toEqual(
      new AuthResponseBuilder()
        .withToken("jwt-token-123")
        .withPasswordSetupRequired(false)
        .withUser({ id: user.id, email: user.email, name: user.name })
        .withMethod(OAuthMethod.login)
        .withReturnTo("/dashboard")
        .build(),
    );
  });

  it("should login and update existing service connection when owned by same user", async () => {
    const user = new UserBuilder().withEmail("user@example.com").build();
    const existingConn = new ServiceConnectionBuilder()
      .withId("conn-1")
      .withUserId(user.id)
      .asGoogle()
      .withProviderAccountId(validInput.providerAccountId)
      .withEmail(user.email)
      .withAccessToken("old-access")
      .withExpiresAt(fixedNow)
      .withScopes(validInput.scopes)
      .withMetadata(null)
      .withCreatedAt(fixedNow)
      .withUpdatedAt(fixedNow)
      .withRefreshToken("old-refresh")
      .build();

    mockUserRepository.findByEmail.mockResolvedValue(user);
    mockServiceConnectionRepository.findByServiceId.mockResolvedValue(existingConn);
    mockServiceConnectionRepository.updateServiceConnection.mockResolvedValue(existingConn);
    mockTokenManager.sign.mockReturnValue("jwt-token-123");

    const result = await useCase.execute(validInput);

    expect(mockServiceConnectionRepository.updateServiceConnection).toHaveBeenCalledTimes(1);
    expect(mockServiceConnectionRepository.createServiceConnection).not.toHaveBeenCalled();
    expect(result.token).toBe("jwt-token-123");
  });

  it("should throw NotFoundError when user does not exist", async () => {
    mockUserRepository.findByEmail.mockResolvedValue(null);

    await expect(useCase.execute(validInput)).rejects.toThrow(
      new NotFoundError(ERRORS.OAUTH_USER_NOT_FOUND),
    );
  });

  it("should throw InvalidCredentialsError when service connection is linked to another user", async () => {
    const user = new UserBuilder().withEmail("user@example.com").build();
    const otherUserConn = new ServiceConnectionBuilder()
      .withId("conn-1")
      .withUserId("another-user-id")
      .asGoogle()
      .withProviderAccountId(validInput.providerAccountId)
      .withEmail("other@example.com")
      .withAccessToken("access")
      .withExpiresAt(fixedNow)
      .withScopes(validInput.scopes)
      .withMetadata(null)
      .withCreatedAt(fixedNow)
      .withUpdatedAt(fixedNow)
      .withRefreshToken("refresh")
      .build();

    mockUserRepository.findByEmail.mockResolvedValue(user);
    mockServiceConnectionRepository.findByServiceId.mockResolvedValue(otherUserConn);

    await expect(useCase.execute(validInput)).rejects.toThrow(
      new InvalidCredentialsError(ERRORS.GOOGLE_ACCOUNT_ALREADY_LINKED),
    );
  });
});
