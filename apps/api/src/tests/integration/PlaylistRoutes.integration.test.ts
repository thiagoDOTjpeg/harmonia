import request from 'supertest';
import { PlaylistWithTracksBuilder, ServiceConnectionBuilder, UserBuilder } from '../builders';
import { UserPlaylist } from '@/domain/entities/UserPlaylist';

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

const mockPlaylistRepo = {
  findByUserIdView: jest.fn(),
};

const mockGetDetailsUseCase = {
  execute: jest.fn(),
};

const mockDeletePlaylistUseCase = {
  execute: jest.fn(),
};

const mockGetCandidatesUseCase = {
  execute: jest.fn(),
};

const mockMatchTrackUseCase = {
  execute: jest.fn(),
};

const mockEnsureConnectionsUseCase = {
  execute: jest.fn(),
};

jest.mock('@/main/factories/repositories.factory', () => ({
  makePrismaIPlaylistRepository: jest.fn(() => mockPlaylistRepo),
}));

jest.mock('@/main/factories/playlist.factory', () => ({
  makeGetPlaylistDetailsUseCase: jest.fn(() => mockGetDetailsUseCase),
  makeDeletePlaylistUseCase: jest.fn(() => mockDeletePlaylistUseCase),
  makeGetTrackCandidatesUseCase: jest.fn(() => mockGetCandidatesUseCase),
  makeManualMatchTrackUseCase: jest.fn(() => mockMatchTrackUseCase),
}));

jest.mock('@/main/factories/service-connection.factory', () => ({
  makeEnsureValidConnectionsUseCase: jest.fn(() => mockEnsureConnectionsUseCase),
}));

import { Container } from '@/main/container';
import app from '@/main/app';

jest.mock('@/main/container');

describe('Integration: PlaylistRoutes', () => {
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

  describe('GET /playlists', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).get('/playlists');

      expect(res.status).toBe(401);
    });

    it('should return 200 with playlists array when authenticated', async () => {
      const playlist = new UserPlaylist(
        'playlist-1',
        'user-123',
        'yt-1',
        'My Youtube Playlist',
        'sp-1',
        'My Spotify Playlist',
        'completed',
        '2026-01-01T00:00:00.000Z',
        10,
        '2026-01-01T00:00:00.000Z',
        '2026-01-01T00:00:00.000Z',
      );

      mockPlaylistRepo.findByUserIdView.mockResolvedValueOnce([playlist]);

      const res = await request(app)
        .get('/playlists')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0].id).toBe('playlist-1');
      expect(res.body[0].youtube_title).toBe('My Youtube Playlist');
    });
  });

  describe('GET /playlists/:id', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).get('/playlists/playlist-1');

      expect(res.status).toBe(401);
    });

    it('should return 200 with playlist details when found', async () => {
      const details = new PlaylistWithTracksBuilder()
        .withId('playlist-1')
        .build();

      mockGetDetailsUseCase.execute.mockResolvedValueOnce(details);

      const res = await request(app)
        .get('/playlists/playlist-1')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body.id).toBe('playlist-1');
      expect(mockGetDetailsUseCase.execute).toHaveBeenCalledWith('playlist-1', 'user-123');
    });
  });

  describe('DELETE /playlists/:id', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).delete('/playlists/playlist-1');

      expect(res.status).toBe(401);
    });

    it('should return 204 when playlist is deleted successfully', async () => {
      mockDeletePlaylistUseCase.execute.mockResolvedValueOnce(undefined);

      const res = await request(app)
        .delete('/playlists/playlist-1')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(204);
      expect(mockDeletePlaylistUseCase.execute).toHaveBeenCalledWith('playlist-1', 'user-123');
    });
  });

  describe('GET /playlists/:id/tracks/:trackId/candidates', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app).get('/playlists/playlist-1/tracks/track-1/candidates');

      expect(res.status).toBe(401);
    });

    it('should return 200 with track candidates', async () => {
      const conn = new ServiceConnectionBuilder().build();
      mockEnsureConnectionsUseCase.execute.mockResolvedValueOnce({
        spotify: conn,
        youtube: conn,
      });

      const candidatesResult = {
        track: { id: 'track-1', title: 'Bohemian Rhapsody' },
        candidates: [{ id: 'sp-track-1', name: 'Bohemian Rhapsody', score: 0.99 }],
      };
      mockGetCandidatesUseCase.execute.mockResolvedValueOnce(candidatesResult);

      const res = await request(app)
        .get('/playlists/playlist-1/tracks/track-1/candidates?q=bohemian')
        .set('Authorization', 'Bearer valid-token');

      expect(res.status).toBe(200);
      expect(res.body).toEqual(candidatesResult);
      expect(mockGetCandidatesUseCase.execute).toHaveBeenCalledWith({
        playlistId: 'playlist-1',
        trackId: 'track-1',
        userId: 'user-123',
        connections: { spotify: conn, youtube: conn },
        query: 'bohemian',
      });
    });
  });

  describe('POST /playlists/:id/tracks/:trackId/match', () => {
    it('should return 401 when token is missing', async () => {
      const res = await request(app)
        .post('/playlists/playlist-1/tracks/track-1/match')
        .send({ candidateId: 'sp-track-1' });

      expect(res.status).toBe(401);
    });

    it('should return 400 when body schema is invalid', async () => {
      const res = await request(app)
        .post('/playlists/playlist-1/tracks/track-1/match')
        .set('Authorization', 'Bearer valid-token')
        .send({});

      expect(res.status).toBe(400);
    });

    it('should return 200 on successful track match with syncNow false', async () => {
      mockMatchTrackUseCase.execute.mockResolvedValueOnce({ success: true });

      const res = await request(app)
        .post('/playlists/playlist-1/tracks/track-1/match')
        .set('Authorization', 'Bearer valid-token')
        .send({
          spotifyTrackId: 'sp-track-1',
          spotifyUri: 'spotify:track:123',
          spotifyArtist: 'Queen',
          syncNow: false,
        });

      expect(res.status).toBe(200);
      expect(mockMatchTrackUseCase.execute).toHaveBeenCalledWith({
        playlistId: 'playlist-1',
        trackId: 'track-1',
        userId: 'user-123',
        connections: undefined,
        spotifyTrackId: 'sp-track-1',
        spotifyUri: 'spotify:track:123',
        spotifyArtist: 'Queen',
        spotifyAlbum: 'Unknown',
        syncNow: false,
      });
    });
  });
});
