import { Track } from "@/domain/entities/Track";

export class TrackBuilder {
  private props = {
    id: "t-1",
    youtubeVideoId: "vid-1",
    youtubeTitle: "Queen - Bohemian Rhapsody",
    youtubeChannel: "Queen Official" as string | null,
    spotifyTrackId: null as string | null,
    spotifyUri: null as string | null,
    spotifyArtist: null as string | null,
    spotifyAlbum: null as string | null,
    matchScore: 0,
    matchedAt: null as Date | null,
    matchSource: null as string | null,
    isOfficialVideo: false,
    isVisualizer: false,
    isLive: false,
    aiConfidence: null as number | null,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withYoutubeVideoId(youtubeVideoId: string): this {
    this.props.youtubeVideoId = youtubeVideoId;
    return this;
  }

  public withYoutubeTitle(youtubeTitle: string): this {
    this.props.youtubeTitle = youtubeTitle;
    return this;
  }

  public withYoutubeChannel(youtubeChannel: string | null): this {
    this.props.youtubeChannel = youtubeChannel;
    return this;
  }

  public withSpotifyTrackId(spotifyTrackId: string | null): this {
    this.props.spotifyTrackId = spotifyTrackId;
    return this;
  }

  public withSpotifyUri(spotifyUri: string | null): this {
    this.props.spotifyUri = spotifyUri;
    return this;
  }

  public withSpotifyArtist(spotifyArtist: string | null): this {
    this.props.spotifyArtist = spotifyArtist;
    return this;
  }

  public withSpotifyAlbum(spotifyAlbum: string | null): this {
    this.props.spotifyAlbum = spotifyAlbum;
    return this;
  }

  public withMatchScore(matchScore: number): this {
    this.props.matchScore = matchScore;
    return this;
  }

  public withMatchedAt(matchedAt: Date | null): this {
    this.props.matchedAt = matchedAt;
    return this;
  }

  public withMatchSource(matchSource: string | null): this {
    this.props.matchSource = matchSource;
    return this;
  }

  public asMatched(options?: {
    spotifyTrackId?: string;
    spotifyUri?: string;
    spotifyArtist?: string;
    spotifyAlbum?: string;
    matchScore?: number;
    matchSource?: string;
    matchedAt?: Date;
  }): this {
    this.props.spotifyTrackId = options?.spotifyTrackId ?? "sp-track-1";
    this.props.spotifyUri = options?.spotifyUri ?? "spotify:track:sp-track-1";
    this.props.spotifyArtist = options?.spotifyArtist ?? "Queen";
    this.props.spotifyAlbum = options?.spotifyAlbum ?? "A Night at the Opera";
    this.props.matchScore = options?.matchScore ?? 0.95;
    this.props.matchSource = options?.matchSource ?? "auto";
    this.props.matchedAt = options?.matchedAt ?? new Date("2026-01-01T00:00:00.000Z");
    return this;
  }

  public asUnmatched(): this {
    this.props.spotifyTrackId = null;
    this.props.spotifyUri = null;
    this.props.spotifyArtist = null;
    this.props.spotifyAlbum = null;
    this.props.matchScore = 0;
    this.props.matchedAt = null;
    this.props.matchSource = null;
    return this;
  }

  public withIsOfficialVideo(isOfficial: boolean): this {
    this.props.isOfficialVideo = isOfficial;
    return this;
  }

  public withIsVisualizer(isVisualizer: boolean): this {
    this.props.isVisualizer = isVisualizer;
    return this;
  }

  public withIsLive(isLive: boolean): this {
    this.props.isLive = isLive;
    return this;
  }

  public withAiConfidence(confidence: number | null): this {
    this.props.aiConfidence = confidence;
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

  public build(): Track {
    return new Track(
      this.props.id,
      this.props.youtubeVideoId,
      this.props.youtubeTitle,
      this.props.youtubeChannel,
      this.props.spotifyTrackId,
      this.props.spotifyUri,
      this.props.spotifyArtist,
      this.props.spotifyAlbum,
      this.props.matchScore,
      this.props.matchedAt,
      this.props.matchSource,
      this.props.isOfficialVideo,
      this.props.isVisualizer,
      this.props.isLive,
      this.props.aiConfidence,
      this.props.createdAt,
      this.props.updatedAt,
    );
  }
}
