import { ServiceProvider } from '@harmonia/shared';
import { Track } from '../../domain/entities/Track';

export interface ITrackRepository {
  findById?(id: string): Promise<Track | null>;

  findByPlatformExternalId?(provider: ServiceProvider, externalId: string): Promise<Track | null>;

  addOrUpdatePlatformMapping?(trackId: string, input: {
    provider: ServiceProvider;
    externalId: string;
    uri?: string | null;
    title?: string | null;
    artist?: string | null;
    album?: string | null;
    matchScore?: number | null;
    rawMetadata?: any;
  }): Promise<void>;

  findByYoutubeVideoId(youtubeVideoId: string): Promise<Track | null>;

  create(input: {
    youtubeVideoId: string;
    youtubeTitle: string;
    youtubeChannel: string | null;
    spotifyTrackId?: string | null;
    spotifyUri?: string | null;
    spotifyArtist?: string | null;
    spotifyAlbum?: string | null;
    matchScore?: number;
    matchSource?: string | null;
  }): Promise<Track>;

  findManyByYoutubeIds(inputs: string[]): Promise<Track[]>;

  updateSpotifyMatch(trackId: string, input: {
    spotifyTrackId: string;
    spotifyUri: string;
    spotifyArtist: string | null;
    spotifyAlbum: string | null;
    matchScore: number;
    matchSource: string;
  }): Promise<Track>;
}