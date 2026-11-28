import { IMusicPlatformClient } from "@/application/ports/music/IMusicPlatformClient";
import { IMusicPlatformClientRegistry } from "@/application/ports/music/IMusicPlatformClientRegistry";
import { ILogger } from "@/application/ports/logger/ILogger";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { IPlaylistTrackRepository } from "@/application/repositories/IPlaylistTrackRepository";
import { ITrackRepository } from "@/application/repositories/ITrackRepository";
import { GenericSyncPlaylistUseCase } from "@/application/use_cases/sync/GenericSyncPlaylistUseCase";
import { ServiceProvider } from "@harmonia/shared";

describe("GenericSyncPlaylistUseCase", () => {
  let useCase: GenericSyncPlaylistUseCase;
  let mockRegistry: jest.Mocked<IMusicPlatformClientRegistry>;
  let mockSourceClient: jest.Mocked<IMusicPlatformClient>;
  let mockTargetClient: jest.Mocked<IMusicPlatformClient>;
  let mockPlaylistRepo: jest.Mocked<IPlaylistRepository>;
  let mockTrackRepo: jest.Mocked<ITrackRepository>;
  let mockPlaylistTrackRepo: jest.Mocked<IPlaylistTrackRepository>;
  let mockLogger: jest.Mocked<ILogger>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockSourceClient = {
      provider: ServiceProvider.GOOGLE,
      getPlaylistInfo: jest.fn().mockResolvedValue({
        id: "source-pl-1",
        title: "Test Playlist",
        itemCount: 2,
      }),
      getPlaylistTracks: jest.fn().mockResolvedValue([
        { id: "t1", title: "Yellow", artist: "Coldplay" },
        { id: "t2", title: "Numb", artist: "Linkin Park" },
      ]),
      searchTrack: jest.fn().mockResolvedValue({
        trackId: "rev-1",
        uri: "rev-uri-1",
        title: "Reverse Track",
        artist: "Reverse Artist",
        matchScore: 0.9,
      }),
      createPlaylist: jest.fn().mockResolvedValue("created-source-pl"),
      addTracksToPlaylist: jest.fn().mockResolvedValue(undefined),
    };

    mockTargetClient = {
      provider: ServiceProvider.SPOTIFY,
      getPlaylistInfo: jest.fn().mockResolvedValue({
        id: "target-pl-1",
        title: "Test Playlist",
        itemCount: 0,
      }),
      getPlaylistTracks: jest.fn().mockResolvedValue([
        { id: "target-t3", title: "Extra Target Song", artist: "Artist X" },
      ]),
      searchTrack: jest.fn().mockResolvedValue({
        trackId: "sp-match-1",
        uri: "spotify:track:sp-match-1",
        title: "Yellow",
        artist: "Coldplay",
        album: "Parachutes",
        matchScore: 0.95,
      }),
      createPlaylist: jest.fn().mockResolvedValue("created-target-pl-1"),
      addTracksToPlaylist: jest.fn().mockResolvedValue(undefined),
    };

    mockRegistry = {
      getClient: jest.fn((provider: ServiceProvider) => {
        if (provider === ServiceProvider.GOOGLE) return mockSourceClient;
        if (provider === ServiceProvider.SPOTIFY) return mockTargetClient;
        throw new Error("Provider not found");
      }),
      registerClient: jest.fn(),
    };

    mockPlaylistRepo = {
      findByYoutubePlaylistId: jest.fn().mockResolvedValue(null),
      findByUserId: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: "db-pl-1" } as any),
      updateSyncStatus: jest.fn().mockResolvedValue(undefined as any),
      delete: jest.fn(),
    };

    mockTrackRepo = {
      findByYoutubeId: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({
        id: "db-t1",
        hasSpotifyMatch: () => false,
      } as any),
      updateSpotifyMatch: jest.fn().mockResolvedValue({} as any),
    } as unknown as jest.Mocked<ITrackRepository>;

    mockPlaylistTrackRepo = {
      create: jest.fn().mockResolvedValue({} as any),
      findByPlaylistId: jest.fn().mockResolvedValue([]),
      updateStatus: jest.fn().mockResolvedValue({} as any),
    } as unknown as jest.Mocked<IPlaylistTrackRepository>;

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      fatal: jest.fn(),
      child: jest.fn().mockReturnThis(),
    };

    useCase = new GenericSyncPlaylistUseCase(
      mockRegistry,
      mockPlaylistRepo,
      mockTrackRepo,
      mockPlaylistTrackRepo,
      mockLogger
    );
  });

  it("should execute one-way sync, creating target playlist and adding matched tracks", async () => {
    const result = await useCase.execute({
      playlistId: "temp-1",
      userId: "user-1",
      sourceProvider: ServiceProvider.GOOGLE,
      targetProvider: ServiceProvider.SPOTIFY,
      sourcePlaylistId: "yt-pl-1",
      sourceAccessToken: "g-token",
      targetAccessToken: "s-token",
      direction: "one_way",
    });

    expect(result.status).toBe("completed");
    expect(mockTargetClient.createPlaylist).toHaveBeenCalled();
    expect(mockTargetClient.addTracksToPlaylist).toHaveBeenCalledWith(
      "created-target-pl-1",
      expect.arrayContaining(["spotify:track:sp-match-1"]),
      "s-token",
      undefined
    );
  });

  it("should execute bidirectional two-way sync, syncing missing tracks back to source", async () => {
    const result = await useCase.execute({
      playlistId: "temp-1",
      userId: "user-1",
      sourceProvider: ServiceProvider.GOOGLE,
      targetProvider: ServiceProvider.SPOTIFY,
      sourcePlaylistId: "yt-pl-1",
      targetPlaylistId: "target-pl-1",
      sourceAccessToken: "g-token",
      targetAccessToken: "s-token",
      direction: "two_way",
    });

    expect(result.status).toBe("completed");
    // Verify reverse sync occurred
    expect(mockTargetClient.getPlaylistTracks).toHaveBeenCalledWith("target-pl-1", "s-token");
    expect(mockSourceClient.addTracksToPlaylist).toHaveBeenCalledWith(
      "yt-pl-1",
      ["rev-uri-1"],
      "g-token"
    );
  });
});
