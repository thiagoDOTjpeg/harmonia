import request from 'supertest';
import { UserBuilder } from '../builders';

process.env.AES_SECRET = Buffer.alloc(32, 1).toString('base64');
process.env.JWT_SECRET = 'test-jwt-secret-for-integration-tests';

jest.mock('@/infrastructure/db/redis/client', () => ({
  RedisInstance: {
    getInstance: jest.fn().mockReturnValue({
      getRedis: jest.fn().mockReturnValue({
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
      }),
    }),
  },
}));

import { Container } from '@/main/container';
import app from '@/main/app';

jest.mock('@/main/container');

describe('Integration: AuthRoutes', () => {
  const mockTokenManager = {
    sign: jest.fn(),
    decode: jest.fn(),
  };

  const mockEmailProvider = {
    sendRequestAccessEmail: jest.fn(),
    sendResetPasswordEmail: jest.fn(),
  };

  const mockStartOAuthUseCase = {
    execute: jest.fn(),
  };

  const mockHandleOAuthCallback = {
    execute: jest.fn(),
  };

  const mockStartLocalRegister = {
    execute: jest.fn(),
  };

  const mockStartLocalLogin = {
    execute: jest.fn(),
  };

  const mockRequestPasswordResetUseCase = {
    execute: jest.fn(),
  };

  const mockResetPasswordUseCase = {
    execute: jest.fn(),
  };

  const mockSetPasswordUseCase = {
    execute: jest.fn(),
  };

  const mockUserRepository = {
    findByUserId: jest.fn(),
    findByEmail: jest.fn(),
  };

  beforeAll(() => {
    (Container.getTokenManager as jest.Mock).mockReturnValue(mockTokenManager);
    (Container.getEmailProvider as jest.Mock).mockReturnValue(mockEmailProvider);
    (Container.getStartOAuthUseCase as jest.Mock).mockReturnValue(mockStartOAuthUseCase);
    (Container.getHandleOAuthCallback as jest.Mock).mockReturnValue(mockHandleOAuthCallback);
    (Container.getStartLocalRegister as jest.Mock).mockReturnValue(mockStartLocalRegister);
    (Container.getStartLocalLogin as jest.Mock).mockReturnValue(mockStartLocalLogin);
    (Container.getRequestPasswordResetUseCase as jest.Mock).mockReturnValue(mockRequestPasswordResetUseCase);
    (Container.getResetPasswordUseCase as jest.Mock).mockReturnValue(mockResetPasswordUseCase);
    (Container.getSetPasswordUseCase as jest.Mock).mockReturnValue(mockSetPasswordUseCase);
    (Container.getUserRepository as jest.Mock).mockReturnValue(mockUserRepository);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockTokenManager.sign.mockImplementation(({ sub }: { sub: string }) => `signed-token-for-${sub}`);
    mockTokenManager.decode.mockImplementation((token: string) => {
      if (token === 'valid-access-token' || token === 'signed-token-for-user-123') {
        return { token: { sub: 'user-123' } };
      }
      if (token === 'valid-refresh-token') {
        return { token: { sub: 'user-123', type: 'refresh' } };
      }
      throw new Error('JsonWebTokenError');
    });
  });

  describe('POST /auth/register', () => {
    it('should register successfully and return 201 with cookies set', async () => {
      const user = new UserBuilder().withId('user-123').withEmail('test@example.com').withName('Test User').build();

      mockStartLocalRegister.execute.mockResolvedValueOnce({
        token: 'signed-token-for-user-123',
        user: { id: user.id, email: user.email, name: user.name },
        isPasswordSetupRequired: false,
      });

      const res = await request(app)
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
          name: 'Test User',
        });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({
        user: { id: user.id, email: user.email, name: user.name },
        isPasswordSetupRequired: false,
      });
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('should return 409 when email is already in use', async () => {
      mockStartLocalRegister.execute.mockResolvedValueOnce({
        error: 'email_in_use',
      });

      const res = await request(app)
        .post('/auth/register')
        .send({
          email: 'duplicate@example.com',
          password: 'Password123!',
          name: 'Duplicate User',
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('email_in_use');
    });

    it('should return 400 when validation fails on request body', async () => {
      const res = await request(app)
        .post('/auth/register')
        .send({
          email: 'not-an-email',
          password: '',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /auth/login', () => {
    it('should login successfully and return 200 with cookies', async () => {
      const user = new UserBuilder().withId('user-123').withEmail('test@example.com').build();

      mockStartLocalLogin.execute.mockResolvedValueOnce({
        token: 'signed-token-for-user-123',
        user: { id: user.id, email: user.email, name: user.name },
        isPasswordSetupRequired: false,
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(res.status).toBe(200);
      expect(res.body.user.id).toBe('user-123');
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('should return 401 when invalid credentials', async () => {
      mockStartLocalLogin.execute.mockResolvedValueOnce({
        error: 'invalid_credentials',
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword!',
        });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('invalid_credentials');
    });

    it('should return 400 when body does not match login schema', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({ email: 'bad-email' });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /auth/refresh', () => {
    it('should refresh token using cookie and return 200 with updated cookies', async () => {
      const user = new UserBuilder().withId('user-123').withEmail('test@example.com').withPasswordHash('hashed').build();
      mockUserRepository.findByUserId.mockResolvedValueOnce(user);

      const res = await request(app)
        .post('/auth/refresh')
        .set('Cookie', ['refresh_token=valid-refresh-token']);

      expect(res.status).toBe(200);
      expect(res.body.user.id).toBe('user-123');
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('should return 401 when no refresh token is provided', async () => {
      const res = await request(app).post('/auth/refresh');

      expect(res.status).toBe(401);
    });

    it('should return 401 when refresh token is invalid', async () => {
      const res = await request(app)
        .post('/auth/refresh')
        .set('Cookie', ['refresh_token=invalid-token']);

      expect(res.status).toBe(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('should clear cookies and return 204', async () => {
      const res = await request(app).post('/auth/logout');

      expect(res.status).toBe(204);
      expect(res.headers['set-cookie']).toBeDefined();
    });
  });

  describe('GET /auth/me', () => {
    it('should return 401 if unauthenticated', async () => {
      const res = await request(app).get('/auth/me');

      expect(res.status).toBe(401);
    });

    it('should return 200 and user data when authenticated via Bearer token', async () => {
      const user = new UserBuilder().withId('user-123').withEmail('test@example.com').withName('Test User').build();
      mockUserRepository.findByUserId.mockResolvedValueOnce(user);

      const res = await request(app)
        .get('/auth/me')
        .set('Authorization', 'Bearer valid-access-token');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      });
    });
  });

  describe('POST /auth/request-reset', () => {
    it('should return 204 when requesting password reset', async () => {
      mockRequestPasswordResetUseCase.execute.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .post('/auth/request-reset')
        .send({ email: 'test@example.com' });

      expect(res.status).toBe(204);
      expect(mockRequestPasswordResetUseCase.execute).toHaveBeenCalledWith({ email: 'test@example.com' });
    });
  });

  describe('POST /auth/reset-password', () => {
    it('should return 204 when reset password succeeds', async () => {
      mockResetPasswordUseCase.execute.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .post('/auth/reset-password')
        .send({
          email: 'test@example.com',
          code: '123456',
          newPassword: 'NewPassword123!',
        });

      expect(res.status).toBe(204);
      expect(mockResetPasswordUseCase.execute).toHaveBeenCalledWith({
        email: 'test@example.com',
        code: '123456',
        newPassword: 'NewPassword123!',
      });
    });
  });

  describe('POST /auth/set-password', () => {
    it('should return 401 when not authenticated', async () => {
      const res = await request(app)
        .post('/auth/set-password')
        .send({ newPassword: 'NewPassword123!' });

      expect(res.status).toBe(401);
    });

    it('should return 204 when authenticated and password set succeeds', async () => {
      const user = new UserBuilder().withId('user-123').build();
      mockUserRepository.findByUserId.mockResolvedValueOnce(user);
      mockSetPasswordUseCase.execute.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .post('/auth/set-password')
        .set('Authorization', 'Bearer valid-access-token')
        .send({ newPassword: 'NewPassword123!' });

      expect(res.status).toBe(204);
      expect(mockSetPasswordUseCase.execute).toHaveBeenCalledWith(user, { newPassword: 'NewPassword123!' });
    });
  });

  describe('POST /auth/request-access', () => {
    it('should return 200 when requesting access email with valid schema', async () => {
      mockEmailProvider.sendRequestAccessEmail.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .post('/auth/request-access')
        .send({
          email: 'lead@example.com',
          name: 'Lead User',
          reason: 'I would love early access to test playlist syncing',
        });

      expect(res.status).toBe(200);
      expect(mockEmailProvider.sendRequestAccessEmail).toHaveBeenCalled();
    });

    it('should return 400 when invalid body', async () => {
      const res = await request(app)
        .post('/auth/request-access')
        .send({
          email: 'not-valid-email',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /auth/:provider (startOAuthFlow)', () => {
    it('should redirect to OAuth provider URL', async () => {
      mockStartOAuthUseCase.execute.mockResolvedValueOnce({
        redirectTo: 'https://accounts.google.com/o/oauth2/v2/auth?test=1',
      });

      const res = await request(app)
        .get('/auth/google?intent=login');

      expect(res.status).toBe(302);
      expect(res.headers.location).toBe('https://accounts.google.com/o/oauth2/v2/auth?test=1');
    });
  });

  describe('GET /auth/:provider/callback (handleOAuthCallback)', () => {
    it('should render callback HTML on successful callback', async () => {
      const user = new UserBuilder().withId('user-123').withEmail('test@example.com').build();
      mockHandleOAuthCallback.execute.mockResolvedValueOnce({
        token: 'signed-token-for-user-123',
        user: { id: user.id, email: user.email, name: user.name },
        method: 'login',
        returnTo: 'http://localhost:3000/dashboard',
        isPasswordSetupRequired: false,
      });

      const res = await request(app)
        .get('/auth/google/callback?code=mock-code&state=mock-state');

      expect(res.status).toBe(200);
      expect(res.text).toContain('<!DOCTYPE html>');
      expect(res.text).toContain('signed-token-for-user-123');
      expect(res.headers['set-cookie']).toBeDefined();
    });
  });
});
