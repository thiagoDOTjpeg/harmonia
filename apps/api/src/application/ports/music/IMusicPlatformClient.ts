import {
  CreatePlaylistParams,
  ServiceProvider,
  TrackSearchQuery,
  UnifiedPlaylistInfo,
  UnifiedTrack,
  UnifiedTrackCandidate,
  UnifiedTrackMatch,
} from "@harmonia/shared";

export interface IMusicPlatformClient {
  readonly provider: ServiceProvider;

  getPlaylistInfo(playlistId: string, accessToken: string): Promise<UnifiedPlaylistInfo>;
  getPlaylistTracks(playlistId: string, accessToken: string): Promise<UnifiedTrack[]>;
  searchTrack(query: TrackSearchQuery, accessToken: string): Promise<UnifiedTrackMatch | null>;
  searchCandidates?(query: TrackSearchQuery, accessToken: string, limit?: number): Promise<UnifiedTrackCandidate[]>;
  createPlaylist(params: CreatePlaylistParams, accessToken: string, accountId?: string): Promise<string>;
  addTracksToPlaylist(playlistId: string, trackIdentifiers: string[], accessToken: string, accountId?: string): Promise<void>;
}
