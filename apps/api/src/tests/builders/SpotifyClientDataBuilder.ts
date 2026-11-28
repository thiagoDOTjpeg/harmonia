import { SpotifySearchResult } from "@/types/spotify";
import { SpotifyTrackCandidateDTO } from "@harmonia/shared";

export class SpotifySearchResultBuilder {
  private props: SpotifySearchResult = {
    trackId: "sp-track-1",
    uri: "spotify:track:1",
    name: "Bohemian Rhapsody",
    artist: "Queen",
    album: "A Night at the Opera",
    matchScore: 0.95,
  };

  public withTrackId(trackId: string): this {
    this.props.trackId = trackId;
    return this;
  }

  public withUri(uri: string): this {
    this.props.uri = uri;
    return this;
  }

  public withName(name: string): this {
    this.props.name = name;
    return this;
  }

  public withArtist(artist: string): this {
    this.props.artist = artist;
    return this;
  }

  public withAlbum(album: string): this {
    this.props.album = album;
    return this;
  }

  public withMatchScore(matchScore: number): this {
    this.props.matchScore = matchScore;
    return this;
  }

  public build(): SpotifySearchResult {
    return { ...this.props };
  }
}

export class SpotifyCandidateBuilder {
  private props: SpotifyTrackCandidateDTO = {
    trackId: "sp-numb",
    uri: "spotify:track:sp-numb",
    name: "Numb",
    artist: "Linkin Park",
    album: "Meteora",
    imageUrl: null,
    durationMs: 185000,
    externalUrl: "https://open.spotify.com/track/sp-numb",
    matchScore: 0.98,
  };

  public withTrackId(trackId: string): this {
    this.props.trackId = trackId;
    return this;
  }

  public withUri(uri: string): this {
    this.props.uri = uri;
    return this;
  }

  public withName(name: string): this {
    this.props.name = name;
    return this;
  }

  public withArtist(artist: string): this {
    this.props.artist = artist;
    return this;
  }

  public withAlbum(album: string): this {
    this.props.album = album;
    return this;
  }

  public withImageUrl(imageUrl: string | null): this {
    this.props.imageUrl = imageUrl;
    return this;
  }

  public withDurationMs(durationMs: number): this {
    this.props.durationMs = durationMs;
    return this;
  }

  public withExternalUrl(externalUrl: string): this {
    this.props.externalUrl = externalUrl;
    return this;
  }

  public withMatchScore(matchScore: number): this {
    this.props.matchScore = matchScore;
    return this;
  }

  public build(): SpotifyTrackCandidateDTO {
    return { ...this.props };
  }
}
