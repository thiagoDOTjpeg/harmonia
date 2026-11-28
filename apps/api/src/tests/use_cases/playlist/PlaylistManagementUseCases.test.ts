import { ILogger } from "@/application/ports/logger/ILogger";
import { ISpotifyMusicClient } from "@/application/ports/spotify/ISpotifyMusicClient";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { IPlaylistTrackRepository } from "@/application/repositories/IPlaylistTrackRepository";
import { ITrackRepository } from "@/application/repositories/ITrackRepository";
import { DeletePlaylistUseCase } from "@/application/use_cases/playlist/DeletePlaylistUseCase";
import { GetPlaylistDetailsUseCase } from "@/application/use_cases/playlist/GetPlaylistDetailsUseCase";
import { GetTrackCandidatesUseCase } from "@/application/use_cases/playlist/GetTrackCandidatesUseCase";
import { ManualMatchTrackUseCase } from "@/application/use_cases/playlist/ManualMatchTrackUseCase";
import { ServiceConnection } from "@/domain/entities/ServiceConnection";
import {
  PlaylistDetailsTrackItemBuilder,
  PlaylistTrackBuilder,
  PlaylistWithTracksBuilder,
  ServiceConnectionBuilder,
  SpotifyCandidateBuilder,
  SyncedPlaylistBuilder,
  TrackBuilder,
} from "@/tests/builders";
import { NotFoundError, ServiceProvider } from "@harmonia/shared";

describe("Playlist Management Use Cases", () => {
  let mockPlaylistRepo: jest.Mocked<Required<IPlaylistRepository>>;
  let mockTrackRepo: jest.Mocked<Required<ITrackRepository>>;
  let mockPlaylistTrackRepo: jest.Mocked<Required<IPlaylistTrackRepository>>;
  let mockSpotifyClient: jest.Mocked<Required<ISpotifyMusicClient>>;
  let mockLogger: jest.Mocked<ILogger>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlaylistRepo = {
      findById: jest.fn(),
      findByIdWithTracks: jest.fn(),
      findByYoutubePlaylistId: jest.fn(),
      findByUserId: jest.fn(),
      create: jest.fn(),
      updateSyncStatus: jest.fn(),
      delete: jest.fn(),
    };

    mockTrackRepo = {
      findById: jest.fn(),
      findByYoutubeVideoId: jest.fn(),
      create: jest.fn(),
      findManyByYoutubeIds: jest.fn(),
      updateSpotifyMatch: jest.fn(),
    };

    mockPlaylistTrackRepo = {
      findByPlaylistId: jest.fn(),
      findByPlaylistAndTrackId: jest.fn(),
      create: jest.fn(),
      updateStatus: jest.fn(),
      existsInPlaylist: jest.fn(),
    };

    mockSpotifyClient = {
      searchTrack: jest.fn(),
      searchCandidates: jest.fn(),
      addTracksToPlaylist: jest.fn(),
      createPlaylist: jest.fn(),
    };

    mockLogger = {
      debug: jest.fn(),
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
      fatal: jest.fn(),
      child: jest.fn().mockReturnThis(),
    };
  });

  describe("GetPlaylistDetailsUseCase", () => {
    it("should return playlist details and track stats when owned by user", async () => {
      const useCase = new GetPlaylistDetailsUseCase(mockPlaylistRepo);

      const playlistDetails = new PlaylistWithTracksBuilder()
        .withId("pl-1")
        .withUserId("user-1")
        .withSyncStatus("partial")
        .withPlaylistTracks([
          new PlaylistDetailsTrackItemBuilder()
            .withId("pt-1")
            .withPosition(0)
            .asSynced()
            .withTrack({
              id: "t-1",
              youtubeVideoId: "vid-1",
              youtubeTitle: "Queen - Bohemian Rhapsody",
              youtubeChannel: "Queen Official",
              spotifyTrackId: "sp-t-1",
              spotifyUri: "spotify:track:sp-t-1",
              spotifyArtist: "Queen",
              spotifyAlbum: "A Night at the Opera",
              matchScore: 0.95,
              matchedAt: new Date("2026-01-01T00:00:00Z"),
              matchSource: "auto",
            })
            .build(),
          new PlaylistDetailsTrackItemBuilder()
            .withId("pt-2")
            .withPosition(1)
            .asFailed()
            .withTrack({
              id: "t-2",
              youtubeVideoId: "vid-2",
              youtubeTitle: "Rare Underground Track",
              youtubeChannel: "Unknown Channel",
              spotifyTrackId: null,
              spotifyUri: null,
              spotifyArtist: null,
              spotifyAlbum: null,
              matchScore: 0,
              matchedAt: null,
              matchSource: null,
            })
            .build(),
        ])
        .build();

      mockPlaylistRepo.findByIdWithTracks!.mockResolvedValue(playlistDetails);

      const result = await useCase.execute("pl-1", "user-1");

      expect(result.id).toBe("pl-1");
      expect(result.stats).toEqual({
        total: 2,
        synced: 1,
        pending: 0,
        failed: 1,
        low_confidence: 0,
      });
      expect(result.tracks).toHaveLength(2);
      expect(result.tracks[0].status).toBe("synced");
      expect(result.tracks[1].status).toBe("failed");
    });

    it("should throw NotFoundError if playlist belongs to another user", async () => {
      const useCase = new GetPlaylistDetailsUseCase(mockPlaylistRepo);

      mockPlaylistRepo.findByIdWithTracks!.mockResolvedValue(
        new PlaylistWithTracksBuilder()
          .withId("pl-1")
          .withUserId("other-user")
          .withPlaylistTracks([])
          .build(),
      );

      await expect(useCase.execute("pl-1", "user-1")).rejects.toThrow(
        NotFoundError,
      );
    });
  });

  describe("GetTrackCandidatesUseCase", () => {
    it("should fetch Spotify candidates for a track", async () => {
      const useCase = new GetTrackCandidatesUseCase(
        mockPlaylistRepo,
        mockTrackRepo,
        mockSpotifyClient,
      );

      mockPlaylistRepo.findById!.mockResolvedValue(
        new SyncedPlaylistBuilder().withId("pl-1").withUserId("user-1").build() as any,
      );

      mockTrackRepo.findById!.mockResolvedValue(
        new TrackBuilder()
          .withId("t-2")
          .withYoutubeVideoId("vid-2")
          .withYoutubeTitle("Linkin Park - Numb")
          .withYoutubeChannel("Linkin Park")
          .asUnmatched()
          .build(),
      );

      mockSpotifyClient.searchCandidates!.mockResolvedValue([
        new SpotifyCandidateBuilder()
          .withTrackId("sp-numb")
          .withUri("spotify:track:sp-numb")
          .withName("Numb")
          .withArtist("Linkin Park")
          .withAlbum("Meteora")
          .withImageUrl(null)
          .withDurationMs(185000)
          .withExternalUrl("https://open.spotify.com/track/sp-numb")
          .withMatchScore(0.98)
          .build(),
      ]);

      const connections = new Map<ServiceProvider, ServiceConnection>([
        [
          ServiceProvider.SPOTIFY,
          new ServiceConnectionBuilder()
            .asSpotify()
            .withId("conn-1")
            .withUserId("user-1")
            .withProviderAccountId("sp-user-1")
            .withEmail("user@test.com")
            .withAccessToken("sp-access-token")
            .withRefreshToken("sp-refresh-token")
            .build(),
        ],
      ]);

      const result = await useCase.execute({
        playlistId: "pl-1",
        trackId: "t-2",
        userId: "user-1",
        connections,
      });

      expect(result.candidates).toHaveLength(1);
      expect(result.candidates[0].trackId).toBe("sp-numb");
      expect(mockSpotifyClient.searchCandidates).toHaveBeenCalledWith(
        expect.objectContaining({
          youtubeTitle: "Linkin Park - Numb",
          channelTitle: "Linkin Park",
        }),
        "sp-access-token",
      );
    });
  });

  describe("ManualMatchTrackUseCase", () => {
    it("should save manual match in DB and immediately sync to Spotify when syncNow is true", async () => {
      const useCase = new ManualMatchTrackUseCase(
        mockPlaylistRepo,
        mockTrackRepo,
        mockPlaylistTrackRepo,
        mockSpotifyClient,
        mockLogger,
      );

      mockPlaylistRepo
        .findByIdWithTracks!.mockResolvedValueOnce(
          new PlaylistWithTracksBuilder()
            .withId("pl-1")
            .withUserId("user-1")
            .withSpotifyPlaylistId("sp-pl-1")
            .withSyncStatus("partial")
            .withPlaylistTracks([])
            .build(),
        )
        .mockResolvedValueOnce(
          new PlaylistWithTracksBuilder()
            .withId("pl-1")
            .withUserId("user-1")
            .withSpotifyPlaylistId("sp-pl-1")
            .withSyncStatus("partial")
            .withPlaylistTracks([
              new PlaylistDetailsTrackItemBuilder()
                .withId("pt-2")
                .asSynced()
                .withTrack({
                  id: "t-2",
                  youtubeVideoId: "vid-2",
                  youtubeTitle: "Linkin Park - Numb",
                  youtubeChannel: "Linkin Park",
                  spotifyTrackId: "sp-numb",
                  spotifyUri: "spotify:track:sp-numb",
                  spotifyArtist: "Numb — Linkin Park",
                  spotifyAlbum: "Meteora",
                  matchScore: 1.0,
                  matchedAt: new Date(),
                  matchSource: "manual",
                })
                .build(),
            ])
            .build(),
        );

      mockTrackRepo.findById!.mockResolvedValue(
        new TrackBuilder()
          .withId("t-2")
          .withYoutubeVideoId("vid-2")
          .withYoutubeTitle("Linkin Park - Numb")
          .withYoutubeChannel("Linkin Park")
          .asUnmatched()
          .build(),
      );

      mockPlaylistTrackRepo.findByPlaylistAndTrackId!.mockResolvedValue(
        new PlaylistTrackBuilder()
          .withId("pt-2")
          .withPlaylistId("pl-1")
          .withTrackId("t-2")
          .asFailed()
          .withPosition(1)
          .build(),
      );

      mockTrackRepo.updateSpotifyMatch.mockResolvedValue(
        new TrackBuilder()
          .withId("t-2")
          .withYoutubeVideoId("vid-2")
          .withYoutubeTitle("Linkin Park - Numb")
          .withYoutubeChannel("Linkin Park")
          .asMatched({
            spotifyTrackId: "sp-numb",
            spotifyUri: "spotify:track:sp-numb",
            spotifyArtist: "Numb — Linkin Park",
            spotifyAlbum: "Meteora",
            matchScore: 1.0,
            matchSource: "manual",
          })
          .build(),
      );

      const connections = new Map<ServiceProvider, ServiceConnection>([
        [
          ServiceProvider.SPOTIFY,
          new ServiceConnectionBuilder()
            .asSpotify()
            .withId("conn-1")
            .withUserId("user-1")
            .withProviderAccountId("sp-user-1")
            .withEmail("user@test.com")
            .withAccessToken("sp-access-token")
            .withRefreshToken("sp-refresh-token")
            .build(),
        ],
      ]);

      const result = await useCase.execute({
        playlistId: "pl-1",
        trackId: "t-2",
        userId: "user-1",
        spotifyTrackId: "sp-numb",
        spotifyUri: "spotify:track:sp-numb",
        spotifyArtist: "Numb — Linkin Park",
        spotifyAlbum: "Meteora",
        syncNow: true,
        connections,
      });

      expect(mockTrackRepo.updateSpotifyMatch).toHaveBeenCalledWith("t-2", {
        spotifyTrackId: "sp-numb",
        spotifyUri: "spotify:track:sp-numb",
        spotifyArtist: "Numb — Linkin Park",
        spotifyAlbum: "Meteora",
        matchScore: 1.0,
        matchSource: "manual",
      });
      expect(mockSpotifyClient.addTracksToPlaylist).toHaveBeenCalledWith(
        "sp-pl-1",
        ["spotify:track:sp-numb"],
        "sp-access-token",
        "sp-user-1",
      );
      expect(mockPlaylistTrackRepo.updateStatus).toHaveBeenCalledWith(
        "pt-2",
        "synced",
      );
      expect(mockPlaylistRepo.updateSyncStatus).toHaveBeenCalledWith(
        "pl-1",
        expect.objectContaining({ status: "completed" }),
      );
      expect(result.syncedToSpotify).toBe(true);
      expect(result.playlistTrackStatus).toBe("synced");
    });
  });

  describe("DeletePlaylistUseCase", () => {
    it("should delete playlist when owned by user", async () => {
      const useCase = new DeletePlaylistUseCase(mockPlaylistRepo);

      mockPlaylistRepo.findById!.mockResolvedValue(
        new SyncedPlaylistBuilder().withId("pl-1").withUserId("user-1").build() as any,
      );

      await useCase.execute("pl-1", "user-1");

      expect(mockPlaylistRepo.delete).toHaveBeenCalledWith("pl-1");
    });
  });
});
