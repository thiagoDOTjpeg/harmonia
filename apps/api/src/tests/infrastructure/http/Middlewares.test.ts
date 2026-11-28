jest.mock("@/main/container", () => ({
  Container: {
    getTokenManager: jest.fn(),
  },
}));

import { AuthMiddleware } from "@/infrastructure/http/express/middlewares/AuthMiddleware";
import { ErrorHandlerMiddleware } from "@/infrastructure/http/express/middlewares/ErrorHandlerMiddleware";
import { RequestIdMiddleware } from "@/infrastructure/http/express/middlewares/RequestIdMiddleware";
import { ACCESS_TOKEN_COOKIE } from "@/infrastructure/http/express/utils/cookies";
import {
  AppError,
  BadRequestError,
  InvalidCredentialsError,
  NotFoundError,
  PlaylistLimitExceededError,
  TokenExchangeError,
  UnathorizedError,
} from "@harmonia/shared";
import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

describe("Express Middlewares", () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let nextFn: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();

    mockReq = {
      headers: {},
      method: "GET",
      url: "/test",
      path: "/test",
    };

    mockRes = {
      setHeader: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      on: jest.fn(),
      statusCode: 200,
    };

    nextFn = jest.fn();
  });

  describe("RequestIdMiddleware", () => {
    it("should set x-request-id from existing header", () => {
      mockReq.headers = { "x-request-id": "custom-uuid-123" };

      RequestIdMiddleware.handle(mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.setHeader).toHaveBeenCalledWith("x-request-id", "custom-uuid-123");
      expect(nextFn).toHaveBeenCalled();
    });

    it("should generate x-request-id if missing", () => {
      RequestIdMiddleware.handle(mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.setHeader).toHaveBeenCalledWith(
        "x-request-id",
        expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/),
      );
      expect(nextFn).toHaveBeenCalled();
    });
  });

  describe("ErrorHandlerMiddleware", () => {
    it("should handle NotFoundError with status 404", () => {
      const err = new NotFoundError("Not found");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(404);
      expect(mockRes.json).toHaveBeenCalledWith({ message: "Not found" });
    });

    it("should handle BadRequestError with status 400", () => {
      const err = new BadRequestError("Bad request");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "bad_request", message: "Bad request" });
    });

    it("should handle InvalidCredentialsError with status 401", () => {
      const err = new InvalidCredentialsError("Invalid credentials");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "invalid_credentials", message: "Invalid credentials" });
    });

    it("should handle UnathorizedError with status 401", () => {
      const err = new UnathorizedError("Unauthorized");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "unathorized", message: "Unauthorized" });
    });

    it("should handle PlaylistLimitExceededError with status 400", () => {
      const err = new PlaylistLimitExceededError("Exceeded limit");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "bad_request", message: "Exceeded limit" });
    });

    it("should handle TokenExchangeError with status 500", () => {
      const err = new TokenExchangeError("Token exchange failed");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "token_exchange", message: "Token exchange failed" });
    });

    it("should handle ZodError with status 400", () => {
      const err = new ZodError([]);
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ error: "bad_request" }));
    });

    it("should handle AppError with status 500", () => {
      const err = new AppError("Generic app error");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ error: "internal_error", message: "Generic app error" });
    });

    it("should handle unhandled Error with status 500", () => {
      const err = new Error("Unexpected crash");
      ErrorHandlerMiddleware.globalErrorHandler(err, mockReq as Request, mockRes as Response, nextFn);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({ message: "Erro Interno de Servidor" });
    });
  });

  describe("AuthMiddleware.extractAccessToken", () => {
    it("should extract token from cookie", () => {
      mockReq.headers = {
        cookie: `${ACCESS_TOKEN_COOKIE}=my-cookie-jwt-token; other=123`,
      };

      const token = AuthMiddleware.extractAccessToken(mockReq as Request);
      expect(token).toBe("my-cookie-jwt-token");
    });

    it("should extract token from Authorization header Bearer", () => {
      mockReq.headers = {
        authorization: "Bearer my-bearer-jwt-token",
      };

      const token = AuthMiddleware.extractAccessToken(mockReq as Request);
      expect(token).toBe("my-bearer-jwt-token");
    });

    it("should throw UnathorizedError when no token is present", () => {
      mockReq.headers = {};

      expect(() => AuthMiddleware.extractAccessToken(mockReq as Request)).toThrow(UnathorizedError);
    });

    it("should throw UnathorizedError when Authorization format is invalid", () => {
      mockReq.headers = { authorization: "Basic token123" };
      expect(() => AuthMiddleware.extractAccessToken(mockReq as Request)).toThrow(UnathorizedError);

      mockReq.headers = { authorization: "Bearer" };
      expect(() => AuthMiddleware.extractAccessToken(mockReq as Request)).toThrow(UnathorizedError);
    });
  });
});
