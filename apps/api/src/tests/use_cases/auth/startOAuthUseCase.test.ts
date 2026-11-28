import { ICodeGenerator } from "@/application/ports/crypto/ICodeGenerator";
import { IAuthUrlProviderFactory } from "@/application/ports/factory/IAuthUrlProviderFactory";
import { IAuthUrlProvider } from "@/application/ports/oauth/IAuthUrlProvider";
import { IStateStore } from "@/application/ports/oauth/IStateStore";
import { StartOAuthUseCase } from "@/application/use_cases/auth/StartOAuthUseCase";
import { OAuthStateBuilder } from "@/tests/builders";
import { createMockAuthUrlFactory, createMockAuthUrlProvider } from "@/tests/factories/MockAuthUrlProviderFactory";
import { createMockCodeGeneratorFactory } from "@/tests/factories/MockCodeGeneratorFactory";
import { createMockStateStore } from "@/tests/factories/MockStateStoreFactory";
import { ERRORS } from "@/types/constant/errors";
import { OAuthState } from "@/types/oauth/state";
import { BadRequestError, OAuthMethod, ServiceProvider } from "@harmonia/shared";

jest.mock("crypto", () => ({
  randomBytes: jest.fn().mockReturnValue(Buffer.from("mocked-entropy-for-test-32b")),
}));

describe("Start OAuth Use Case", () => {
  let useCase: StartOAuthUseCase;
  let mockOAuthStateStore: jest.Mocked<IStateStore<OAuthState>>;
  let MockAuthUrlProviderFactory: jest.Mocked<IAuthUrlProviderFactory>;
  let mockAuthUrlProvider: jest.Mocked<IAuthUrlProvider>;
  let mockCodeGenerator: jest.Mocked<ICodeGenerator>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockOAuthStateStore = createMockStateStore<OAuthState>();
    MockAuthUrlProviderFactory = createMockAuthUrlFactory();
    mockAuthUrlProvider = createMockAuthUrlProvider();
    mockCodeGenerator = createMockCodeGeneratorFactory();

    useCase = new StartOAuthUseCase(mockOAuthStateStore, MockAuthUrlProviderFactory, mockCodeGenerator);
  });

  it("should generate the state, persist in the store and return the url for redirect", async () => {
    const redirectToValue = "http://redirectTo.com.br";
    const expectedState = Buffer.from("mocked-entropy-for-test-32b").toString("base64url");

    MockAuthUrlProviderFactory.getStrategy.mockReturnValue(mockAuthUrlProvider);
    mockAuthUrlProvider.buildAuthUrl.mockReturnValue(redirectToValue);
    mockCodeGenerator.generateState.mockReturnValue(expectedState);

    const mockState = new OAuthStateBuilder()
      .asLogin()
      .withReturnTo("http://returnto.com.br")
      .withUserId("userid-123,")
      .build();

    const { redirectTo } = await useCase.execute(
      mockState.method,
      ServiceProvider.GOOGLE,
      mockState.returnTo,
      mockState.userId,
    );

    expect(MockAuthUrlProviderFactory.getStrategy).toHaveBeenCalledWith(ServiceProvider.GOOGLE);
    expect(mockOAuthStateStore.set).toHaveBeenCalledWith(
      expectedState,
      { method: mockState.method, returnTo: mockState.returnTo, userId: mockState.userId },
      600,
    );

    expect(mockAuthUrlProvider.buildAuthUrl).toHaveBeenCalledWith(expectedState);
    expect(redirectTo).toEqual(redirectToValue);
  });

  it("should propagate error when strategy is not found", async () => {
    const error = new BadRequestError(ERRORS.SERVICE_CONNECTION_INVALID);

    MockAuthUrlProviderFactory.getStrategy.mockImplementation(() => {
      throw error;
    });

    await expect(useCase.execute(
      OAuthMethod.login,
      ServiceProvider.SPOTIFY,
    )).rejects.toThrow(error);

    expect(mockOAuthStateStore.set).not.toHaveBeenCalled();
  });
});
