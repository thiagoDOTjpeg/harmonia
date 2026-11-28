import { AuthResponse, OAuthMethod } from "@harmonia/shared";

export class AuthResponseBuilder {
  private props: AuthResponse = {
    token: "jwt-token-123",
    isPasswordSetupRequired: false,
    user: {
      id: "user-1",
      email: "user@example.com",
      name: "Default User",
    },
    method: OAuthMethod.login,
    returnTo: "/dashboard",
  };

  public withToken(token: string): this {
    this.props.token = token;
    return this;
  }

  public withPasswordSetupRequired(required: boolean = true): this {
    this.props.isPasswordSetupRequired = required;
    return this;
  }

  public withUser(user: { id: string; email: string; name: string }): this {
    this.props.user = user;
    return this;
  }

  public withMethod(method: OAuthMethod): this {
    this.props.method = method;
    return this;
  }

  public withReturnTo(returnTo?: string): this {
    this.props.returnTo = returnTo;
    return this;
  }

  public build(): AuthResponse {
    return { ...this.props, user: { ...this.props.user } };
  }
}
