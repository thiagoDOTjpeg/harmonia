import { SyncPlaylistJobData } from "@/types/sync-job";

export class SyncPlaylistJobDataBuilder {
  private props: SyncPlaylistJobData = {
    playlistId: "playlist-db-1",
    userId: "user-123",
    youtubePlaylistId: "yt-playlist-123",
    googleAccessToken: "google-token",
    spotifyAccessToken: "spotify-token",
    spotifyUserId: "spotify-user-123",
  };

  public withPlaylistId(playlistId: string): this {
    this.props.playlistId = playlistId;
    return this;
  }

  public withUserId(userId: string): this {
    this.props.userId = userId;
    return this;
  }

  public withYoutubePlaylistId(youtubePlaylistId: string): this {
    this.props.youtubePlaylistId = youtubePlaylistId;
    return this;
  }

  public withGoogleAccessToken(token: string): this {
    this.props.googleAccessToken = token;
    return this;
  }

  public withSpotifyAccessToken(token: string): this {
    this.props.spotifyAccessToken = token;
    return this;
  }

  public withSpotifyUserId(userId: string): this {
    this.props.spotifyUserId = userId;
    return this;
  }

  public withPriority(priority: number): this {
    this.props.priority = priority;
    return this;
  }

  public build(): SyncPlaylistJobData {
    return { ...this.props };
  }
}
