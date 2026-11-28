export interface PlaylistTrackWithTrackItem {
  id: string;
  position: number | null;
  status: "pending" | "synced" | "failed";
  addedAt: Date;
  track: {
    id: string;
    youtubeVideoId: string;
    youtubeTitle: string;
    youtubeChannel: string | null;
    spotifyTrackId: string | null;
    spotifyUri: string | null;
    spotifyArtist: string | null;
    spotifyAlbum: string | null;
    matchScore: number;
    matchedAt: Date | null;
    matchSource: string | null;
  };
}

export class PlaylistDetailsTrackItemBuilder {
  private props: PlaylistTrackWithTrackItem = {
    id: "pt-1",
    position: 0,
    status: "synced",
    addedAt: new Date("2026-01-01T00:00:00Z"),
    track: {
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
    },
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withPosition(position: number | null): this {
    this.props.position = position;
    return this;
  }

  public withStatus(status: "pending" | "synced" | "failed"): this {
    this.props.status = status;
    return this;
  }

  public asSynced(): this {
    this.props.status = "synced";
    return this;
  }

  public asPending(): this {
    this.props.status = "pending";
    return this;
  }

  public asFailed(): this {
    this.props.status = "failed";
    this.props.track.spotifyTrackId = null;
    this.props.track.spotifyUri = null;
    this.props.track.spotifyArtist = null;
    this.props.track.spotifyAlbum = null;
    this.props.track.matchScore = 0;
    this.props.track.matchedAt = null;
    this.props.track.matchSource = null;
    return this;
  }

  public withTrack(track: PlaylistTrackWithTrackItem["track"]): this {
    this.props.track = track;
    return this;
  }

  public build(): PlaylistTrackWithTrackItem {
    return {
      ...this.props,
      track: { ...this.props.track },
    };
  }
}

export interface PlaylistWithTracksData {
  id: string;
  userId: string;
  youtubePlaylistId: string;
  youtubeUrl: string;
  youtubeTitle: string | null;
  spotifyPlaylistId: string;
  spotifyUrl: string;
  spotifyTitle: string | null;
  syncStatus: string;
  lastSyncedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  playlistTracks: PlaylistTrackWithTrackItem[];
}

export class PlaylistWithTracksBuilder {
  private props: PlaylistWithTracksData = {
    id: "pl-1",
    userId: "user-1",
    youtubePlaylistId: "yt-pl-1",
    youtubeUrl: "https://youtube.com/playlist?list=yt-pl-1",
    youtubeTitle: "Rock Hits",
    spotifyPlaylistId: "sp-pl-1",
    spotifyUrl: "https://open.spotify.com/playlist/sp-pl-1",
    spotifyTitle: "Rock Hits",
    syncStatus: "partial",
    lastSyncedAt: new Date("2026-01-01T00:00:00Z"),
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    playlistTracks: [],
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withUserId(userId: string): this {
    this.props.userId = userId;
    return this;
  }

  public withSyncStatus(syncStatus: string): this {
    this.props.syncStatus = syncStatus;
    return this;
  }

  public withSpotifyPlaylistId(id: string): this {
    this.props.spotifyPlaylistId = id;
    return this;
  }

  public withPlaylistTracks(playlistTracks: PlaylistTrackWithTrackItem[]): this {
    this.props.playlistTracks = playlistTracks;
    return this;
  }

  public addPlaylistTrack(track: PlaylistTrackWithTrackItem): this {
    this.props.playlistTracks.push(track);
    return this;
  }

  public build(): PlaylistWithTracksData {
    return {
      ...this.props,
      playlistTracks: [...this.props.playlistTracks],
    };
  }
}

export { PlaylistWithTracksBuilder as PlaylistDetailsBuilder };
