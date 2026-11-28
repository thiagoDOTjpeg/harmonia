import { IGoogleMusicClient } from "@/application/ports/google/IGoogleMusicClient";
import { ILogger } from "@/application/ports/logger/ILogger";
import { ISpotifyMusicClient } from "@/application/ports/spotify/ISpotifyMusicClient";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { IPlaylistTrackRepository } from "@/application/repositories/IPlaylistTrackRepository";
import { ITrackRepository } from "@/application/repositories/ITrackRepository";
import { SyncYouTubePlaylistToSpotifyUseCase } from "@/application/use_cases/sync/SyncYouTubePlaylistToSpotifyUseCase";
import { PlaylistTrack } from "@/domain/entities/PlaylistTrack";
import {
  GooglePlaylistInfoBuilder,
  GooglePlaylistItemBuilder,
  SpotifySearchResultBuilder,
  SyncedPlaylistBuilder,
  SyncPlaylistJobDataBuilder,
  TrackBuilder,
} from "@/tests/builders";
import { SyncPlaylistJobData } from "@/types/sync-job";

describe("SyncYouTubePlaylistToSpotifyUseCase", () => {
  let useCase: SyncYouTubePlaylistToSpotifyUseCase;
  let mockPlaylistRepo: jest.Mocked<IPlaylistRepository>;
  let mockTrackRepo: jest.Mocked<ITrackRepository>;
  let mockPlaylistTrackRepo: jest.Mocked<IPlaylistTrackRepository>;
  let mockGoogleClient: jest.Mocked<IGoogleMusicClient>;
  let mockSpotifyClient: jest.Mocked<ISpotifyMusicClient>;
  let mockLogger: jest.Mocked<ILogger>;

  const baseJobData: SyncPlaylistJobData = new SyncPlaylistJobDataBuilder()
    .withPlaylistId("playlist-db-1")
    .withUserId("user-123")
    .withYoutubePlaylistId("yt-playlist-123")
    .withGoogleAccessToken("google-token")
    .withSpotifyAccessToken("spotify-token")
    .withSpotifyUserId("spotify-user-123")
    .build();

  beforeEach(() => {
    jest.clearAllMocks();

    mockPlaylistRepo = {
      findByYoutubePlaylistId: jest.fn(),
      findByUserId: jest.fn(),
      create: jest.fn(),
      updateSyncStatus: jest.fn(),
      delete: jest.fn(),
    };

    mockTrackRepo = {
      findByYoutubeVideoId: jest.fn(),
      create: jest.fn(),
      findManyByYoutubeIds: jest.fn(),
      updateSpotifyMatch: jest.fn(),
    };

    mockPlaylistTrackRepo = {
      findByPlaylistId: jest.fn(),
      create: jest.fn(),
      updateStatus: jest.fn(),
      existsInPlaylist: jest.fn(),
    };

    mockGoogleClient = {
      getPlaylistInfo: jest.fn(),
      getPlaylistItems: jest.fn(),
    };

    mockSpotifyClient = {
      searchTrack: jest.fn(),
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

    useCase = new SyncYouTubePlaylistToSpotifyUseCase(
      mockPlaylistRepo,
      mockTrackRepo,
      mockPlaylistTrackRepo,
      mockGoogleClient,
      mockSpotifyClient,
      mockLogger,
    );
  });

  it("should complete full sync flow: fetch from YouTube, search on Spotify, create playlist, and add tracks", async () => {
    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-playlist-123")
        .withTitle("Rock Classics")
        .withChannelTitle("MyChannel")
        .withDescription("Best rock songs")
        .withItemCount(2)
        .build(),
    );

    mockGoogleClient.getPlaylistItems.mockResolvedValue([
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-1")
        .withTitle("Queen - Bohemian Rhapsody")
        .withChannelTitle("Queen Official")
        .withVideoOwnerChannelTitle("Queen Official")
        .build(),
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-2")
        .withTitle("Nirvana - Smells Like Teen Spirit")
        .withChannelTitle("NirvanaVEVO")
        .withVideoOwnerChannelTitle("NirvanaVEVO")
        .build(),
    ]);

    mockTrackRepo.findManyByYoutubeIds.mockResolvedValue([]);
    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(null);
    mockSpotifyClient.createPlaylist.mockResolvedValue("sp-playlist-123");
    mockPlaylistRepo.create.mockResolvedValue(new SyncedPlaylistBuilder().build());
    mockPlaylistTrackRepo.findByPlaylistId.mockResolvedValue([]);

    mockTrackRepo.create.mockImplementation(async (input) =>
      new TrackBuilder()
        .withId(`db-${input.youtubeVideoId}`)
        .withYoutubeVideoId(input.youtubeVideoId)
        .withYoutubeTitle(input.youtubeTitle)
        .withYoutubeChannel(input.youtubeChannel)
        .build(),
    );

    mockSpotifyClient.searchTrack
      .mockResolvedValueOnce(
        new SpotifySearchResultBuilder()
          .withTrackId("sp-track-1")
          .withUri("spotify:track:1")
          .withName("Bohemian Rhapsody")
          .withArtist("Queen")
          .withAlbum("A Night at the Opera")
          .withMatchScore(0.95)
          .build(),
      )
      .mockResolvedValueOnce(
        new SpotifySearchResultBuilder()
          .withTrackId("sp-track-2")
          .withUri("spotify:track:2")
          .withName("Smells Like Teen Spirit")
          .withArtist("Nirvana")
          .withAlbum("Nevermind")
          .withMatchScore(0.92)
          .build(),
      );

    mockTrackRepo.updateSpotifyMatch.mockImplementation(
      async (trackId, match) =>
        new TrackBuilder()
          .withId(trackId)
          .withSpotifyTrackId(match.spotifyTrackId)
          .withSpotifyUri(match.spotifyUri)
          .withSpotifyArtist(match.spotifyArtist)
          .withSpotifyAlbum(match.spotifyAlbum)
          .withMatchScore(match.matchScore)
          .build(),
    );

    const result = await useCase.execute(baseJobData);

    expect(mockSpotifyClient.createPlaylist).toHaveBeenCalledWith(
      "Rock Classics",
      "spotify-token",
      "spotify-user-123",
      "Synced from YouTube • Best rock songs",
    );
    expect(mockPlaylistRepo.create).toHaveBeenCalledTimes(1);
    expect(mockSpotifyClient.addTracksToPlaylist).toHaveBeenCalledWith(
      "sp-playlist-123",
      ["spotify:track:1", "spotify:track:2"],
      "spotify-token",
      "spotify-user-123",
    );
    expect(mockPlaylistRepo.updateSyncStatus).toHaveBeenCalledWith(
      "playlist-db-1",
      expect.objectContaining({ status: "completed" }),
    );
    expect(result).toMatchObject({
      playlistId: "playlist-db-1",
      totalTracks: 2,
      syncedTracks: 2,
      failedTracks: 0,
      newTracks: 2,
      duplicates: 0,
      status: "completed",
    });
  });

  it("should mark status as partial when some tracks are not found on Spotify", async () => {
    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-playlist-123")
        .withTitle("Mixed Playlist")
        .withChannelTitle("MyChannel")
        .withDescription("")
        .withItemCount(2)
        .build(),
    );

    mockGoogleClient.getPlaylistItems.mockResolvedValue([
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-1")
        .withTitle("Known Song")
        .withChannelTitle("Artist")
        .withVideoOwnerChannelTitle("Artist")
        .build(),
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-2")
        .withTitle("Obscure Unreleased Remix 2007")
        .withChannelTitle("RandomUser")
        .withVideoOwnerChannelTitle("RandomUser")
        .build(),
    ]);

    mockTrackRepo.findManyByYoutubeIds.mockResolvedValue([]);
    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(
      new SyncedPlaylistBuilder().build(),
    );
    mockPlaylistTrackRepo.findByPlaylistId.mockResolvedValue([]);

    mockTrackRepo.create.mockImplementation(async (input) =>
      new TrackBuilder()
        .withId(`db-${input.youtubeVideoId}`)
        .withYoutubeVideoId(input.youtubeVideoId)
        .withYoutubeTitle(input.youtubeTitle)
        .build(),
    );

    mockSpotifyClient.searchTrack
      .mockResolvedValueOnce(
        new SpotifySearchResultBuilder()
          .withTrackId("sp-track-1")
          .withUri("spotify:track:1")
          .withName("Known Song")
          .withArtist("Artist")
          .withAlbum("Album")
          .withMatchScore(0.9)
          .build(),
      )
      .mockResolvedValueOnce(null);

    mockTrackRepo.updateSpotifyMatch.mockImplementation(
      async (trackId, match) =>
        new TrackBuilder()
          .withId(trackId)
          .withSpotifyTrackId(match.spotifyTrackId)
          .withSpotifyUri(match.spotifyUri)
          .withMatchScore(match.matchScore)
          .build(),
    );

    const result = await useCase.execute(baseJobData);

    expect(mockSpotifyClient.createPlaylist).not.toHaveBeenCalled();
    expect(mockSpotifyClient.addTracksToPlaylist).toHaveBeenCalledWith(
      "sp-playlist-123",
      ["spotify:track:1"],
      "spotify-token",
      "spotify-user-123",
    );
    expect(mockPlaylistRepo.updateSyncStatus).toHaveBeenCalledWith(
      "playlist-db-1",
      expect.objectContaining({ status: "partial" }),
    );
    expect(result).toMatchObject({
      totalTracks: 2,
      syncedTracks: 1,
      failedTracks: 1,
      status: "partial",
    });
  });

  it("should mark status as failed when all tracks fail to match on Spotify", async () => {
    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-playlist-123")
        .withTitle("Unmatchable Playlist")
        .withChannelTitle("MyChannel")
        .withDescription("")
        .withItemCount(1)
        .build(),
    );

    mockGoogleClient.getPlaylistItems.mockResolvedValue([
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-1")
        .withTitle("Non-music video")
        .withChannelTitle("Vlog")
        .withVideoOwnerChannelTitle("Vlog")
        .build(),
    ]);

    mockTrackRepo.findManyByYoutubeIds.mockResolvedValue([]);
    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(
      new SyncedPlaylistBuilder().build(),
    );
    mockPlaylistTrackRepo.findByPlaylistId.mockResolvedValue([]);
    mockTrackRepo.create.mockResolvedValue(new TrackBuilder().build());
    mockSpotifyClient.searchTrack.mockResolvedValue(null);

    const result = await useCase.execute(baseJobData);

    expect(mockSpotifyClient.addTracksToPlaylist).not.toHaveBeenCalled();
    expect(mockPlaylistRepo.updateSyncStatus).toHaveBeenCalledWith(
      "playlist-db-1",
      expect.objectContaining({ status: "failed" }),
    );
    expect(result).toMatchObject({
      totalTracks: 1,
      syncedTracks: 0,
      failedTracks: 1,
      status: "failed",
    });
  });

  it("should handle duplicate Spotify matches by selecting the best video and incrementing duplicateCount", async () => {
    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-playlist-123")
        .withTitle("Duplicates Playlist")
        .withChannelTitle("MyChannel")
        .withDescription("")
        .withItemCount(2)
        .build(),
    );

    mockGoogleClient.getPlaylistItems.mockResolvedValue([
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-reupload")
        .withTitle("Song Title (Lyrics)")
        .withChannelTitle("FanChannel")
        .withVideoOwnerChannelTitle("FanChannel")
        .build(),
      new GooglePlaylistItemBuilder()
        .withVideoId("vid-official")
        .withTitle("Song Title (Official Video)")
        .withChannelTitle("ArtistVEVO")
        .withVideoOwnerChannelTitle("ArtistVEVO")
        .build(),
    ]);

    mockTrackRepo.findManyByYoutubeIds.mockResolvedValue([]);
    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(
      new SyncedPlaylistBuilder().build(),
    );
    mockPlaylistTrackRepo.findByPlaylistId.mockResolvedValue([]);

    mockTrackRepo.create.mockImplementation(async (input) =>
      new TrackBuilder()
        .withId(`db-${input.youtubeVideoId}`)
        .withYoutubeVideoId(input.youtubeVideoId)
        .withYoutubeTitle(input.youtubeTitle)
        .build(),
    );

    mockSpotifyClient.searchTrack.mockResolvedValue(
      new SpotifySearchResultBuilder()
        .withTrackId("sp-same-track")
        .withUri("spotify:track:same")
        .withName("Song Title")
        .withArtist("Artist")
        .withAlbum("Album")
        .withMatchScore(0.95)
        .build(),
    );

    mockTrackRepo.updateSpotifyMatch.mockImplementation(
      async (trackId, match) =>
        new TrackBuilder()
          .withId(trackId)
          .withSpotifyTrackId(match.spotifyTrackId)
          .withSpotifyUri(match.spotifyUri)
          .withMatchScore(match.matchScore)
          .build(),
    );

    const result = await useCase.execute(baseJobData);

    expect(result.duplicates).toBe(1);
    expect(result.syncedTracks).toBe(1);
    expect(mockSpotifyClient.addTracksToPlaylist).toHaveBeenCalledWith(
      "sp-playlist-123",
      ["spotify:track:same"],
      "spotify-token",
      "spotify-user-123",
    );
  });

  it("should handle API rate limits and batching (>100 tracks) gracefully", async () => {
    const videos = Array.from({ length: 120 }, (_, i) =>
      new GooglePlaylistItemBuilder()
        .withVideoId(`vid-${i}`)
        .withTitle(`Song ${i}`)
        .withChannelTitle("Channel")
        .withVideoOwnerChannelTitle("Channel")
        .build(),
    );

    const existingTracks = videos.map((v, i) =>
      new TrackBuilder()
        .withId(`db-${i}`)
        .withYoutubeVideoId(v.videoId)
        .withYoutubeTitle(v.title)
        .withSpotifyTrackId(`sp-${i}`)
        .withSpotifyUri(`spotify:track:${i}`)
        .withMatchScore(0.9)
        .build(),
    );

    mockGoogleClient.getPlaylistInfo.mockResolvedValue(
      new GooglePlaylistInfoBuilder()
        .withId("yt-playlist-123")
        .withTitle("Large Playlist")
        .withChannelTitle("Channel")
        .withDescription("")
        .withItemCount(120)
        .build(),
    );
    mockGoogleClient.getPlaylistItems.mockResolvedValue(videos);
    mockTrackRepo.findManyByYoutubeIds.mockResolvedValue(existingTracks);
    mockPlaylistRepo.findByYoutubePlaylistId.mockResolvedValue(
      new SyncedPlaylistBuilder().build(),
    );
    mockPlaylistTrackRepo.findByPlaylistId.mockResolvedValue(
      [] as PlaylistTrack[],
    );

    // First batch of 100 throws rate limit error, second batch of 20 succeeds
    mockSpotifyClient.addTracksToPlaylist
      .mockRejectedValueOnce(new Error("429 Too Many Requests"))
      .mockResolvedValueOnce(undefined);

    const result = await useCase.execute(baseJobData);

    expect(mockSpotifyClient.addTracksToPlaylist).toHaveBeenCalledTimes(2);
    expect(
      mockSpotifyClient.addTracksToPlaylist.mock.calls[0][1],
    ).toHaveLength(100);
    expect(
      mockSpotifyClient.addTracksToPlaylist.mock.calls[1][1],
    ).toHaveLength(20);
    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.objectContaining({ error: expect.any(Error) }),
      expect.stringContaining("Occurred an error on the batching add"),
    );
    expect(result.status).toBe("completed");
  });

  it("should log critical error and rethrow when fetching YouTube playlist info fails", async () => {
    const apiError = new Error("YouTube API Quota Exceeded");
    mockGoogleClient.getPlaylistInfo.mockRejectedValue(apiError);

    await expect(useCase.execute(baseJobData)).rejects.toThrow(
      "YouTube API Quota Exceeded",
    );
    expect(mockLogger.error).toHaveBeenCalledWith(
      { err: apiError },
      "CRITICAL: Sync failed",
    );
  });
});
