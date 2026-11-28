import request from 'supertest';
import { ServiceConnectionBuilder, UserBuilder } from '../builders';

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

const mockEnsureConnectionsUseCase = {
  execute: jest.fn(),
};

const mockStartSyncUseCase = {
  execute: jest.fn(),
};

const mockSyncMusicService = {
  retrySync: jest.fn(),
};

jest.mock('@/main/factories/service-connection.factory', () => ({
  makeEnsureValidConnectionsUseCase: jest.fn(() => mockEnsureConnectionsUseCase),
}));

jest.mock('@/main/factories/sync.factory', () => ({
  makeStartYoutubePlaylistToSpotifySyncUseCase: jest.fn(() => mockStartSyncUseCase),
  makeSyncMusicService: jest.fn(() => mockSyncMusicService),
}));

import { Container } from '@/main/container';
import app from '@/main/app';

jest.mock('@/main/container');

describe('Integration: SyncRoutes', () => {
  const mockTokenManager = {
    decode: jest.fn(),
  };

  const mockUserRepository = {
    findByUserId: jest.fn(),
  };

  const authenticatedUser = new UserBuilder()
    .withId('user-123')
    .withEmail('user@test.com')
    .build();

  beforeAll(() => {
    (Container.getTokenManager as jest.Mock).mockReturnValue(mockTokenManager);
    (Container.getUserRepository as jest.Mock).mockReturnValue(mockUserRepository);
    (Container.getSyncMusicService as jest.Mock).mockReturnValue(mockSyncMusicService);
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

  describe('POST /sync/playlist', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app)
        .post('/sync/playlist')
        .send({ youtubePlaylistId: 'yt-playlist-123' });

      expect(res.status).toBe(401);
    });

    it('should return 400 when body is invalid', async () => {
      const res = await request(app)
        .post('/sync/playlist')
        .set('Authorization', 'Bearer valid-token')
        .send({});

      expect(res.status).toBe(400);
    });

    it('should return 200 with sync job info when valid payload is sent', async () => {
      const conn = new ServiceConnectionBuilder().build();
      mockEnsureConnectionsUseCase.execute.mockResolvedValueOnce({
        spotify: conn,
        youtube: conn,
      });

      const syncResult = {
        jobId: 'job-123',
        status: 'queued',
      };
      mockStartSyncUseCase.execute.mockResolvedValueOnce(syncResult);

      const res = await request(app)
        .post('/sync/playlist')
        .set('Authorization', 'Bearer valid-token')
        .send({
          youtubePlaylistId: 'yt-playlist-123',
          priority: 5,
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual(syncResult);
      expect(mockStartSyncUseCase.execute).toHaveBeenCalledWith({
        connections: { spotify: conn, youtube: conn },
        userId: 'user-123',
        youtubePlaylistId: 'yt-playlist-123',
        priority: 5,
      });
    });
  });

  describe('POST /sync/:jobId/retry', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).post('/sync/job-123/retry');

      expect(res.status).toBe(401);
    });

    it('should return 200 with retry result when authenticated', async () => {
      const retryResult = {
        jobId: 'job-123',
        status: 'retrying',
      };
      mockSyncMusicService.retrySync.mockResolvedValueOnce(retryResult);

      const res = await request(app)
        .post('/sync/job-123/retry')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(retryResult);
      expect(mockSyncMusicService.retrySync).toHaveBeenCalledWith({
        jobId: 'job-123',
      });
    });
  });
});
