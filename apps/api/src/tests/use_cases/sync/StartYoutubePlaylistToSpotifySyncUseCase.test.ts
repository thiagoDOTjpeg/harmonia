import { IGoogleMusicClient } from "@/application/ports/google/IGoogleMusicClient";
import { ILogger } from "@/application/ports/logger/ILogger";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { StartYoutubePlaylistToSpotifySyncUseCase } from "@/application/use_cases/sync/StartYoutubePlaylistToSpotifySyncUseCase";
import { ServiceConnection } from "@/domain/entities/ServiceConnection";
import {
  GooglePlaylistInfoBuilder,
  ServiceConnectionBuilder,
  SyncedPlaylistBuilder,
} from "@/tests/builders";
import { PlaylistSyncQueue } from "@/infrastructure/queue/PlaylistSyncQueue";
import { ERRORS } from "@/types/constant/errors";
import { PlaylistLimitExceededError, ServiceProvider } from "@harmonia/shared";

describe("StartYoutubePlaylistToSpotifySyncUseCase", () => {
  let useCase: StartYoutubePlaylistToSpotifySyncUseCase;
  let mockSyncQueue: jest.Mocked<PlaylistSyncQueue>;
  let mockPlaylistRepo: jest.Mocked<IPlaylistRepository>;
  let mockGoogleClient: jest.Mocked<IGoogleMusicClient>;
  let mockLogger: jest.Mocked<ILogger>;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.PLAYLIST_MAX_SONGS = "100";

    mockSyncQueue = {
      addSyncJob: jest.fn(),
    } as unknown as jest.Mocked<PlaylistSyncQueue>;

    mockPlaylistRepo = {
      findByYoutubePlaylistId: jest.fn(),
      findByUserId: jest.fn(),
      create: jest.fn(),
      updateSyncStatus: jest.fn(),
      delete: jest.fn(),
    };

    mockGoogleClient = {
      getPlaylistInfo: jest.fn(),
      getPlaylistItems: jest.fn(),
    };

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      fatal: jest.fn(),
      child: jest.fn().mockReturnThis(),
    };

    useCase = new StartYoutubePlaylistToSpotifySyncUseCase(
      mockSyncQueue,
      mockPlaylistRepo,
      mockGoogleClient,
      mockLogger,
    );
  });

  it("should throw SERVICE_CONNECTIONS_NOT_ACTIVE when Google or Spotify connection is missing", async () => {
    const connections = new Map<ServiceProvider, ServiceConnection>();
    connections.set(
      ServiceProvider.GOOGLE,
      new ServiceConnectionBuilder()
        .asGoogle()
        .withId("conn-google")
        .withUserId("user-123")
        .withAccessToken("g-token")
        .build(),
    );

    await expect(
      useCase.execute({
        connections,
        userId: "user-123",
        youtubePlaylistId: "yt-123",
      }),
    ).rejects.toThrow(ERRORS.SERVICE_CONNECTIONS_NOT_ACTIVE);
  });

  it("should throw PlaylistLimitExceededError when playlist exceeds PLAYLIST_MAX_SONGS", async () => {
    const connections = new Map<ServiceProvider, ServiceConnection>([
      [
        ServiceProvider.GOOGLE,
        new ServiceConnectionBuilder()
          .asGoogle()
          .withId("conn-google")
          .withUserId("user-123")
          .withAccessToken("g-token")
          .build(),
      ],
      [
        ServiceProvider.SPOTIFY,
        new ServiceConnectionBuilder()
          .asSpotify()
          .withId("conn-spotify")
          .withUserId("user-123")
          .withAccessToken("sp-token")
          .build(),
      ],
    ]);

    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-123")
        .withTitle("Huge Playlist")
        .withChannelTitle("Channel")
        .withDescription("")
        .withItemCount(150)
        .build(),
    );

    await expect(
      useCase.execute({
        connections,
        userId: "user-123",
        youtubePlaylistId: "yt-123",
      }),
    ).rejects.toThrow(PlaylistLimitExceededError);

    expect(mockSyncQueue.addSyncJob).not.toHaveBeenCalled();
  });

  it("should enqueue sync job and return pending status when connections and playlist are valid", async () => {
    const connections = new Map<ServiceProvider, ServiceConnection>([
      [
        ServiceProvider.GOOGLE,
        new ServiceConnectionBuilder()
          .asGoogle()
          .withId("conn-google")
          .withUserId("user-123")
          .withAccessToken("g-token")
          .build(),
      ],
      [
        ServiceProvider.SPOTIFY,
        new ServiceConnectionBuilder()
          .asSpotify()
          .withId("conn-spotify")
          .withUserId("user-123")
          .withAccessToken("sp-token")
          .withProviderAccountId("spotify-user-id")
          .build(),
      ],
    ]);

    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-123")
        .withTitle("Valid Playlist")
        .withChannelTitle("Channel")
        .withDescription("")
        .withItemCount(25)
        .build(),
    );

    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(
      new SyncedPlaylistBuilder()
        .withId("playlist-db-1")
        .withUserId("user-123")
        .withYoutubePlaylistId("yt-123")
        .withYoutubeUrl("url")
        .withYoutubeTitle("Valid Playlist")
        .withSpotifyPlaylistId("sp-123")
        .withSpotifyUrl("sp-url")
        .withSpotifyTitle("Valid Playlist")
        .asCompleted()
        .withLastSyncedAt(new Date())
        .build(),
    );

    mockSyncQueue.addSyncJob.mockResolvedValue({ id: "job-999" } as any);

    const result = await useCase.execute({
      connections,
      userId: "user-123",
      youtubePlaylistId: "yt-123",
    });

    expect(mockSyncQueue.addSyncJob).toHaveBeenCalledWith({
      playlistId: "playlist-db-1",
      userId: "user-123",
      youtubePlaylistId: "yt-123",
      googleAccessToken: "g-token",
      spotifyAccessToken: "sp-token",
      spotifyUserId: "spotify-user-id",
      priority: 10,
    });

    expect(result).toEqual({
      jobId: "job-999",
      playlistId: "playlist-db-1",
      status: "pending",
      message: "Sincronização iniciada. Use /sync/status/:jobId para acompanhar",
    });
  });
});
