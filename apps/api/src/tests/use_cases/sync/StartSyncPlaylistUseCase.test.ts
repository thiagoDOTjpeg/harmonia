import { IMusicPlatformClient } from "@/application/ports/music/IMusicPlatformClient";
import { IMusicPlatformClientRegistry } from "@/application/ports/music/IMusicPlatformClientRegistry";
import { ILogger } from "@/application/ports/logger/ILogger";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { StartSyncPlaylistUseCase } from "@/application/use_cases/sync/StartSyncPlaylistUseCase";
import { ServiceConnection } from "@/domain/entities/ServiceConnection";
import { ServiceConnectionBuilder } from "@/tests/builders";
import { PlaylistSyncQueue } from "@/infrastructure/queue/PlaylistSyncQueue";
import { ERRORS } from "@/types/constant/errors";
import { PlaylistLimitExceededError, ServiceProvider } from "@harmonia/shared";

describe("StartSyncPlaylistUseCase", () => {
  let useCase: StartSyncPlaylistUseCase;
  let mockSyncQueue: jest.Mocked<PlaylistSyncQueue>;
  let mockPlaylistRepo: jest.Mocked<IPlaylistRepository>;
  let mockClientRegistry: jest.Mocked<IMusicPlatformClientRegistry>;
  let mockGoogleClient: jest.Mocked<IMusicPlatformClient>;
  let mockSpotifyClient: jest.Mocked<IMusicPlatformClient>;
  let mockLogger: jest.Mocked<ILogger>;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PLAYLIST_MAX_SONGS = "100";

    mockSyncQueue = {
      addSyncJob: jest.fn().mockResolvedValue({ id: "job-123" }),
    } as unknown as jest.Mocked<PlaylistSyncQueue>;

    mockPlaylistRepo = {
      findByYoutubePlaylistId: jest.fn().mockResolvedValue(null),
      findByUserId: jest.fn(),
      create: jest.fn(),
      updateSyncStatus: jest.fn(),
      delete: jest.fn(),
    };

    mockGoogleClient = {
      provider: ServiceProvider.GOOGLE,
      getPlaylistInfo: jest.fn().mockResolvedValue({
        id: "yt-list-1",
        title: "My YT Playlist",
        itemCount: 10,
      }),
      getPlaylistTracks: jest.fn(),
      searchTrack: jest.fn(),
      createPlaylist: jest.fn(),
      addTracksToPlaylist: jest.fn(),
    };

    mockSpotifyClient = {
      provider: ServiceProvider.SPOTIFY,
      getPlaylistInfo: jest.fn().mockResolvedValue({
        id: "sp-list-1",
        title: "My Spotify Playlist",
        itemCount: 20,
      }),
      getPlaylistTracks: jest.fn(),
      searchTrack: jest.fn(),
      createPlaylist: jest.fn(),
      addTracksToPlaylist: jest.fn(),
    };

    mockClientRegistry = {
      getClient: jest.fn((provider: ServiceProvider) => {
        if (provider === ServiceProvider.GOOGLE) return mockGoogleClient;
        if (provider === ServiceProvider.SPOTIFY) return mockSpotifyClient;
        throw new Error("Unknown provider");
      }),
      registerClient: jest.fn(),
    };

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      fatal: jest.fn(),
      child: jest.fn().mockReturnThis(),
    };

    useCase = new StartSyncPlaylistUseCase(
      mockSyncQueue,
      mockPlaylistRepo,
      mockClientRegistry,
      mockLogger
    );
  });

  it("should throw error if source connection is missing", async () => {
    const connections = new Map<ServiceProvider, ServiceConnection>();

    await expect(
      useCase.execute({
        userId: "user-1",
        connections,
        sourcePlaylistId: "yt-123",
      })
    ).rejects.toThrow(ERRORS.SERVICE_CONNECTIONS_NOT_ACTIVE);
  });

  it("should throw error if playlist exceeds max allowed tracks", async () => {
    mockGoogleClient.getPlaylistInfo.mockResolvedValueOnce({
      id: "yt-list-1",
      title: "Huge Playlist",
      itemCount: 150,
    });

    const connections = new Map<ServiceProvider, ServiceConnection>();
    connections.set(
      ServiceProvider.GOOGLE,
      new ServiceConnectionBuilder().asGoogle().withAccessToken("g-token").build()
    );
    connections.set(
      ServiceProvider.SPOTIFY,
      new ServiceConnectionBuilder().asSpotify().withAccessToken("s-token").build()
    );

    await expect(
      useCase.execute({
        userId: "user-1",
        connections,
        sourcePlaylistId: "yt-list-1",
      })
    ).rejects.toThrow(PlaylistLimitExceededError);
  });

  it("should successfully queue generic bidirectional sync job (Spotify -> Google)", async () => {
    const connections = new Map<ServiceProvider, ServiceConnection>();
    connections.set(
      ServiceProvider.GOOGLE,
      new ServiceConnectionBuilder().asGoogle().withAccessToken("g-token").build()
    );
    connections.set(
      ServiceProvider.SPOTIFY,
      new ServiceConnectionBuilder().asSpotify().withAccessToken("s-token").build()
    );

    const result = await useCase.execute({
      userId: "user-1",
      connections,
      sourceProvider: ServiceProvider.SPOTIFY,
      targetProvider: ServiceProvider.GOOGLE,
      sourcePlaylistId: "sp-list-1",
      direction: "two_way",
    });

    expect(result.jobId).toBe("job-123");
    expect(mockSpotifyClient.getPlaylistInfo).toHaveBeenCalledWith("sp-list-1", "s-token");
    expect(mockSyncQueue.addSyncJob).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceProvider: ServiceProvider.SPOTIFY,
        targetProvider: ServiceProvider.GOOGLE,
        sourcePlaylistId: "sp-list-1",
        direction: "two_way",
      })
    );
  });
});
