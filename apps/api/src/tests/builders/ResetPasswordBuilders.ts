import { ResetState } from "@/types/auth";
import { RequestResetPasswordDTO, ResetPasswordDTO } from "@harmonia/shared";

export class ResetStateBuilder {
  private props: ResetState = {
    randomCode: "123456",
  };

  public withRandomCode(randomCode: string): this {
    this.props.randomCode = randomCode;
    return this;
  }

  public build(): ResetState {
    return { ...this.props };
  }
}

export class ResetPasswordDTOBuilder {
  private props: ResetPasswordDTO = {
    code: "123456",
    email: "test@gmail.com",
    newPassword: "newPassword-123",
  };

  public withCode(code: string): this {
    this.props.code = code;
    return this;
  }

  public withEmail(email: string): this {
    this.props.email = email;
    return this;
  }

  public withNewPassword(newPassword: string): this {
    this.props.newPassword = newPassword;
    return this;
  }

  public build(): ResetPasswordDTO {
    return { ...this.props };
  }
}

export class RequestResetPasswordDTOBuilder {
  private props: RequestResetPasswordDTO = {
    email: "test@gmail.com",
  };

  public withEmail(email: string): this {
    this.props.email = email;
    return this;
  }

  public build(): RequestResetPasswordDTO {
    return { ...this.props };
  }
}
