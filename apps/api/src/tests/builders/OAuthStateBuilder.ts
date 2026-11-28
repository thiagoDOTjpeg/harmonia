import { OAuthState } from "@/types/oauth/state";
import { OAuthMethod } from "@harmonia/shared";

export class OAuthStateBuilder {
  private props: OAuthState = {
    method: OAuthMethod.login,
    returnTo: "/dashboard",
    userId: "default-user-id",
  };

  public withMethod(method: OAuthMethod): this {
    this.props.method = method;
    return this;
  }

  public asLogin(): this {
    this.props.method = OAuthMethod.login;
    return this;
  }

  public asRegister(): this {
    this.props.method = OAuthMethod.register;
    return this;
  }

  public asConnect(): this {
    this.props.method = OAuthMethod.connect;
    return this;
  }

  public withReturnTo(returnTo?: string): this {
    this.props.returnTo = returnTo;
    return this;
  }

  public withUserId(userId?: string): this {
    this.props.userId = userId;
    return this;
  }

  public withoutUserId(): this {
    delete this.props.userId;
    return this;
  }

  public build(): OAuthState {
    return { ...this.props };
  }
}
