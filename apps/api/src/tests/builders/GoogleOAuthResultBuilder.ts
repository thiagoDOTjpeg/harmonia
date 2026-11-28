import { GoogleOAuthResult } from "@/types/oauth/results";

export class GoogleOAuthResultBuilder {
  private props: GoogleOAuthResult = {
    tokens: {
      access_token: "google-access-123",
      refresh_token: "google-refresh-123",
      expires_in: 3600,
    },
    profile: {
      sub: "google-sub-123",
      email: "user@example.com",
      name: "Google User",
      email_verified: true,
    },
    youtubeChannelId: "yt-channel-123",
  };

  public withAccessToken(token: string): this {
    this.props.tokens.access_token = token;
    return this;
  }

  public withRefreshToken(token?: string): this {
    this.props.tokens.refresh_token = token;
    return this;
  }

  public withExpiresIn(expiresIn: number): this {
    this.props.tokens.expires_in = expiresIn;
    return this;
  }

  public withTokens(tokens: GoogleOAuthResult["tokens"]): this {
    this.props.tokens = { ...tokens };
    return this;
  }

  public withProfile(profile: GoogleOAuthResult["profile"]): this {
    this.props.profile = { ...profile };
    return this;
  }

  public withSub(sub: string): this {
    this.props.profile.sub = sub;
    return this;
  }

  public withEmail(email: string): this {
    this.props.profile.email = email;
    return this;
  }

  public withName(name: string): this {
    this.props.profile.name = name;
    return this;
  }

  public withYoutubeChannelId(channelId?: string): this {
    this.props.youtubeChannelId = channelId;
    return this;
  }

  public build(): GoogleOAuthResult {
    return {
      tokens: { ...this.props.tokens },
      profile: { ...this.props.profile },
      youtubeChannelId: this.props.youtubeChannelId,
    };
  }
}
