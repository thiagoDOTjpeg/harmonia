import { ServiceConnection } from "@/domain/entities/ServiceConnection";
import { ServiceProvider } from "@harmonia/shared";
import { JsonValue } from "@prisma/client/runtime/client";

export class ServiceConnectionBuilder {
  private props = {
    id: "conn-1",
    userId: "default-user-id",
    provider: ServiceProvider.GOOGLE,
    providerAccountId: "google-sub-123",
    email: "user@example.com" as string | null,
    accessToken: "access-token-123",
    expiresAt: new Date("2026-01-01T13:00:00.000Z") as Date | null,
    scopes: "openid email profile",
    metadata: null as JsonValue | null,
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    updatedAt: new Date("2026-01-01T12:00:00.000Z"),
    refreshToken: "refresh-token-123" as string | null | undefined,
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withUserId(userId: string): this {
    this.props.userId = userId;
    return this;
  }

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

  public withEmail(email: string | null): this {
    this.props.email = email;
    return this;
  }

  public withAccessToken(accessToken: string): this {
    this.props.accessToken = accessToken;
    return this;
  }

  public withRefreshToken(refreshToken: string | null | undefined): this {
    this.props.refreshToken = refreshToken;
    return this;
  }

  public withExpiresAt(expiresAt: Date | null): this {
    this.props.expiresAt = expiresAt;
    return this;
  }

  public withScopes(scopes: string): this {
    this.props.scopes = scopes;
    return this;
  }

  public withMetadata(metadata: JsonValue | null): this {
    this.props.metadata = metadata;
    return this;
  }

  public withCreatedAt(createdAt: Date): this {
    this.props.createdAt = createdAt;
    return this;
  }

  public withUpdatedAt(updatedAt: Date): this {
    this.props.updatedAt = updatedAt;
    return this;
  }

  public build(): ServiceConnection {
    return new ServiceConnection(
      this.props.id,
      this.props.userId,
      this.props.provider,
      this.props.providerAccountId,
      this.props.email,
      this.props.accessToken,
      this.props.expiresAt,
      this.props.scopes,
      this.props.metadata,
      this.props.createdAt,
      this.props.updatedAt,
      this.props.refreshToken,
    );
  }
}
