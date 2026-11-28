import { Container } from "@/main/container";

export const makeTokenManager = () => {
  return Container.getTokenManager();
};

export const makeEmailProvider = () => {
  return Container.getEmailProvider();
};

export const makeStartOAuthUseCase = () => {
  return Container.getStartOAuthUseCase();
};

export const makeHandleOAuthCallbackUseCase = () => {
  return Container.getHandleOAuthCallback();
};

export const makeStartLocalRegisterUseCase = () => {
  return Container.getStartLocalRegister();
};

export const makeStartLocalLoginUseCase = () => {
  return Container.getStartLocalLogin();
};

export const makeRequestPasswordResetUseCase = () => {
  return Container.getRequestPasswordResetUseCase();
};

export const makeResetPasswordUseCase = () => {
  return Container.getResetPasswordUseCase();
};

export const makeSetPasswordUseCase = () => {
  return Container.getSetPasswordUseCase();
};

export const makeUserRepository = () => {
  return Container.getUserRepository();
};
