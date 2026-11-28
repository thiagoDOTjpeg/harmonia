import { ConnectServiceInput, OAuthNormalizedData } from "@/types/oauth/callback";
import { ServiceProvider } from "@harmonia/shared";

export class OAuthNormalizedDataBuilder {
  private props: ConnectServiceInput = {
    provider: ServiceProvider.GOOGLE,
    providerAccountId: "google-sub-123",
    email: "user@example.com",
    name: "Test User",
    accessToken: "access-token-123",
    refreshToken: "refresh-token-123",
    expiresIn: 3600,
    scopes: "openid email profile",
    metadata: { youtubeChannelId: "yt-123" },
    returnTo: "/dashboard",
    loggedUserId: "default-user-id",
  };

  public withProvider(provider: ServiceProvider): this {
    this.props.provider = provider;
    return this;
  }

  public asGoogle(): this {
    this.props.provider = ServiceProvider.GOOGLE;
    return this;
  }

  public asSpotify(): this {
    this.props.provider = ServiceProvider.SPOTIFY;
    return this;
  }

  public withProviderAccountId(providerAccountId: string): this {
    this.props.providerAccountId = providerAccountId;
    return this;
  }

  public withEmail(email: string): this {
    this.props.email = email;
    return this;
  }

  public withName(name: string): this {
    this.props.name = name;
    return this;
  }

  public withAccessToken(accessToken: string): this {
    this.props.accessToken = accessToken;
    return this;
  }

  public withRefreshToken(refreshToken?: string): this {
    this.props.refreshToken = refreshToken;
    return this;
  }

  public withExpiresIn(expiresIn: number): this {
    this.props.expiresIn = expiresIn;
    return this;
  }

  public withScopes(scopes: string): this {
    this.props.scopes = scopes;
    return this;
  }

  public withMetadata(metadata?: any): this {
    this.props.metadata = metadata;
    return this;
  }

  public withReturnTo(returnTo?: string): this {
    this.props.returnTo = returnTo;
    return this;
  }

  public withLoggedUserId(loggedUserId: string): this {
    this.props.loggedUserId = loggedUserId;
    return this;
  }

  public build(): OAuthNormalizedData {
    const { loggedUserId, ...normalizedData } = this.props;
    return { ...normalizedData };
  }

  public buildConnectServiceInput(): ConnectServiceInput {
    return { ...this.props };
  }
}
