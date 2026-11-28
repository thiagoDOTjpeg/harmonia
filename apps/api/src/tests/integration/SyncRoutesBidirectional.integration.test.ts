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

const mockStartSyncPlaylistUseCase = {
  execute: jest.fn(),
};

jest.mock('@/main/factories/service-connection.factory', () => ({
  makeEnsureValidConnectionsUseCase: jest.fn(() => mockEnsureConnectionsUseCase),
}));

jest.mock('@/main/factories/sync.factory', () => ({
  makeStartSyncPlaylistUseCase: jest.fn(() => mockStartSyncPlaylistUseCase),
  makeStartYoutubePlaylistToSpotifySyncUseCase: jest.fn(),
}));

import { Container } from '@/main/container';
import app from '@/main/app';

jest.mock('@/main/container');

describe('Integration: SyncRoutes (Bidirectional & Generic)', () => {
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

  it('should accept bidirectional sync request (Spotify -> Google, two_way) and trigger StartSyncPlaylistUseCase', async () => {
    const connSpotify = new ServiceConnectionBuilder().asSpotify().build();
    const connGoogle = new ServiceConnectionBuilder().asGoogle().build();

    const connectionsMap = new Map();
    connectionsMap.set('spotify', connSpotify);
    connectionsMap.set('google', connGoogle);

    mockEnsureConnectionsUseCase.execute.mockResolvedValueOnce(connectionsMap);

    const syncResult = {
      jobId: 'generic-job-456',
      status: 'pending',
      message: 'Sincronização iniciada',
    };
    mockStartSyncPlaylistUseCase.execute.mockResolvedValueOnce(syncResult);

    const res = await request(app)
      .post('/sync/playlist')
      .set('Authorization', 'Bearer valid-token')
      .send({
        sourcePlaylistId: 'sp-playlist-999',
        sourceProvider: 'spotify',
        targetProvider: 'google',
        direction: 'two_way',
      });

    expect(res.status).toBe(200);
    expect(res.body).toEqual(syncResult);
    expect(mockStartSyncPlaylistUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'user-123',
        sourcePlaylistId: 'sp-playlist-999',
        sourceProvider: 'spotify',
        targetProvider: 'google',
        direction: 'two_way',
      })
    );
  });
});
