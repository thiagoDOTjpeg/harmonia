import request from 'supertest';
import { ServiceConnectionBuilder, UserBuilder } from '../builders';
import { UserSummary } from '@/domain/entities/UserSummary';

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

const mockUserRepo = {
  getUserSummary: jest.fn(),
};

const mockServiceConnectionRepo = {
  findAllByUserId: jest.fn(),
};

const mockRevokeUseCase = {
  execute: jest.fn(),
};

jest.mock('@/main/factories/repositories.factory', () => ({
  makePrismaIUserRsepository: jest.fn(() => mockUserRepo),
  makePrismaIServiceConnectionRepository: jest.fn(() => mockServiceConnectionRepo),
}));

jest.mock('@/main/factories/service-connection.factory', () => ({
  makeRevokeServiceConnectionUseCase: jest.fn(() => mockRevokeUseCase),
}));

import { Container } from '@/main/container';
import app from '@/main/app';

jest.mock('@/main/container');

describe('Integration: UserRoutes', () => {
  const mockTokenManager = {
    decode: jest.fn(),
  };

  const mockUserRepository = {
    findByUserId: jest.fn(),
  };

  const authenticatedUser = new UserBuilder()
    .withId('user-123')
    .withEmail('test@example.com')
    .withName('Test User')
    .build();

  beforeAll(() => {
    (Container.getTokenManager as jest.Mock).mockReturnValue(mockTokenManager);
    (Container.getUserRepository as jest.Mock).mockReturnValue(mockUserRepository);
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockTokenManager.decode.mockImplementation((token: string) => {
      if (token === 'valid-token') {
        return { token: { sub: 'user-123' } };
      }
      throw new Error('JsonWebTokenError');
    });

    mockUserRepository.findByUserId.mockImplementation(async (id: string) => {
      if (id === 'user-123') return authenticatedUser;
      return null;
    });
  });

  describe('GET /user/dashboard', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).get('/user/dashboard');

      expect(res.status).toBe(401);
    });

    it('should return 200 with user summary DTO when authenticated', async () => {
      const summary = new UserSummary(
        'user-123',
        'test@example.com',
        'Test User',
        '2026-01-01T00:00:00.000Z',
        true,
        true,
        5,
        3,
        100,
        75,
        15,
        '2026-01-02T00:00:00.000Z',
        [],
      );
      mockUserRepo.getUserSummary.mockResolvedValueOnce(summary);

      const res = await request(app)
        .get('/user/dashboard')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        user_id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        user_created_at: '2026-01-01T00:00:00.000Z',
        is_spotify_connected: true,
        is_youtube_connected: true,
        total_playlists: 5,
        synced_playlists: 3,
        total_songs: 100,
        synced_songs: 75,
        synced_songs_last_7_days: 15,
        last_sync_at: '2026-01-02T00:00:00.000Z',
        recent_syncs: [],
      });
      expect(mockUserRepo.getUserSummary).toHaveBeenCalledWith('user-123');
    });

    it('should return 404 when user summary is not found', async () => {
      mockUserRepo.getUserSummary.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/user/dashboard')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
    });
  });

  describe('GET /user/connections', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).get('/user/connections');

      expect(res.status).toBe(401);
    });

    it('should return 200 with connection list when authenticated', async () => {
      const conn = new ServiceConnectionBuilder()
        .withId('conn-1')
        .withUserId('user-123')
        .asSpotify()
        .withProviderAccountId('spotify-acc-1')
        .build();

      mockServiceConnectionRepo.findAllByUserId.mockResolvedValueOnce([conn]);

      const res = await request(app)
        .get('/user/connections')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe('conn-1');
      expect(res.body[0].provider).toBe('spotify');
    });

    it('should return 404 when no connections are found (null returned)', async () => {
      mockServiceConnectionRepo.findAllByUserId.mockResolvedValueOnce(null);

      const res = await request(app)
        .get('/user/connections')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /user/connection/:id', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).delete('/user/connection/conn-1');

      expect(res.status).toBe(401);
    });

    it('should return 204 when successfully revoking connection', async () => {
      mockRevokeUseCase.execute.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .delete('/user/connection/conn-1')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(204);
      expect(mockRevokeUseCase.execute).toHaveBeenCalledWith('user-123', 'conn-1');
    });
  });
});
