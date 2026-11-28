export interface UnifiedPlaylistInfo {
  id: string;
  title: string;
  description?: string | null;
  itemCount: number;
  url?: string;
  channelOrOwner?: string | null;
}

export interface UnifiedTrack {
  id: string;
  uri?: string;
  title: string;
  artist: string;
  album?: string;
  durationMs?: number | null;
  imageUrl?: string | null;
  channelOrOwner?: string | null;
  isrc?: string;
  externalUrl?: string;
}

export interface TrackSearchQuery {
  title: string;
  artist?: string;
  album?: string;
  rawQuery?: string;
  limit?: number;
}

export interface UnifiedTrackMatch {
  trackId: string;
  uri: string;
  title: string;
  artist: string;
  album?: string;
  matchScore: number;
  durationMs?: number | null;
  imageUrl?: string | null;
  externalUrl?: string;
}

export interface UnifiedTrackCandidate extends UnifiedTrackMatch {
  album: string;
}

export interface CreatePlaylistParams {
  name: string;
  description?: string;
  isPublic?: boolean;
}
