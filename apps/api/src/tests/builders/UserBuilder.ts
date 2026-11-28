import { User } from "@/domain/entities/User";

export class UserBuilder {
  private props: {
    id: string;
    email: string;
    name: string;
    passwordHash: string | null;
    emailVerifiedAt: Date | null;
  } = {
    id: "default-user-id",
    email: "default@example.com",
    name: "Default User",
    passwordHash: "hashed_password_safe",
    emailVerifiedAt: new Date(),
  };

  public withId(id: string): UserBuilder {
    this.props.id = id;
    return this;
  }

  public withName(name: string): UserBuilder {
    this.props.name = name;
    return this;
  }

  public withEmail(email: string): UserBuilder {
    this.props.email = email;
    return this;
  }

  public withPasswordHash(hash: string | null): UserBuilder {
    this.props.passwordHash = hash;
    return this;
  }

  public withoutPassword(): UserBuilder {
    this.props.passwordHash = null;
    return this;
  }

  public unverified(): UserBuilder {
    this.props.emailVerifiedAt = null;
    return this;
  }

  public verified(date: Date = new Date()): UserBuilder {
    this.props.emailVerifiedAt = date;
    return this;
  }

  public build(): User {
    return User.reconstitute(this.props);
  }
}
