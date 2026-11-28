import { SyncedPlaylist } from "@/domain/entities/SyncedPlaylist";

export class SyncedPlaylistBuilder {
  private props = {
    id: "playlist-db-1",
    userId: "user-123",
    youtubePlaylistId: "yt-playlist-123",
    youtubeUrl: "https://www.youtube.com/playlist?list=yt-playlist-123",
    youtubeTitle: "My YouTube Playlist" as string | null,
    spotifyPlaylistId: "sp-playlist-123",
    spotifyUrl: "https://open.spotify.com/playlist/sp-playlist-123",
    spotifyTitle: "My YouTube Playlist" as string | null,
    syncStatus: "pending",
    lastSyncedAt: null as Date | null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withUserId(userId: string): this {
    this.props.userId = userId;
    return this;
  }

  public withYoutubePlaylistId(id: string): this {
    this.props.youtubePlaylistId = id;
    return this;
  }

  public withYoutubeUrl(url: string): this {
    this.props.youtubeUrl = url;
    return this;
  }

  public withYoutubeTitle(title: string | null): this {
    this.props.youtubeTitle = title;
    return this;
  }

  public withSpotifyPlaylistId(id: string): this {
    this.props.spotifyPlaylistId = id;
    return this;
  }

  public withSpotifyUrl(url: string): this {
    this.props.spotifyUrl = url;
    return this;
  }

  public withSpotifyTitle(title: string | null): this {
    this.props.spotifyTitle = title;
    return this;
  }

  public withSyncStatus(status: string): this {
    this.props.syncStatus = status;
    return this;
  }

  public asPending(): this {
    this.props.syncStatus = "pending";
    return this;
  }

  public asSyncing(): this {
    this.props.syncStatus = "syncing";
    return this;
  }

  public asCompleted(): this {
    this.props.syncStatus = "completed";
    return this;
  }

  public asPartial(): this {
    this.props.syncStatus = "partial";
    return this;
  }

  public asFailed(): this {
    this.props.syncStatus = "failed";
    return this;
  }

  public withLastSyncedAt(lastSyncedAt: Date | null): this {
    this.props.lastSyncedAt = lastSyncedAt;
    return this;
  }

  public withCreatedAt(createdAt: Date): this {
    this.props.createdAt = createdAt;
    return this;
  }

  public withUpdatedAt(updatedAt: Date): this {
    this.props.updatedAt = updatedAt;
    return this;
  }

  public build(): SyncedPlaylist {
    return new SyncedPlaylist(
      this.props.id,
      this.props.userId,
      this.props.youtubePlaylistId,
      this.props.youtubeUrl,
      this.props.youtubeTitle,
      this.props.spotifyPlaylistId,
      this.props.spotifyUrl,
      this.props.spotifyTitle,
      this.props.syncStatus,
      this.props.lastSyncedAt,
      this.props.createdAt,
      this.props.updatedAt,
    );
  }
}
