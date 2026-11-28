import { IGoogleMusicClient } from "@/application/ports/google/IGoogleMusicClient";
import { IMusicPlatformClient } from "@/application/ports/music/IMusicPlatformClient";
import { MusicMatchingService } from "@/domain/services/MusicMatchingService";
import { logger } from "@/infrastructure/logger";
import { ERRORS } from "@/types/constant/errors";
import { YouTubePlaylistInfo, YouTubeVideo } from "@/types/google";
import { YouTubePlaylistItemsResponse, YouTubePlaylistResponse } from "@/types/playlist";
import {
  AppError,
  CreatePlaylistParams,
  ServiceProvider,
  TrackSearchQuery,
  UnifiedPlaylistInfo,
  UnifiedTrack,
  UnifiedTrackCandidate,
  UnifiedTrackMatch,
} from "@harmonia/shared";

export class GoogleMusicClient implements IGoogleMusicClient, IMusicPlatformClient {
  readonly provider = ServiceProvider.GOOGLE;

  async getPlaylistInfo(
    playlistId: string,
    accessToken: string
  ): Promise<YouTubePlaylistInfo & UnifiedPlaylistInfo> {
    const params = new URLSearchParams({
      part: "snippet,contentDetails",
      id: playlistId,
    });
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/playlists?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      throw new AppError(ERRORS.PLAYLIST_NOT_FOUND);
    }

    const data = (await response.json()) as YouTubePlaylistResponse;
    const playlist = data.items?.[0];

    if (!playlist) {
      throw new Error(ERRORS.PLAYLIST_NOT_FOUND);
    }

    return {
      id: playlist.id,
      title: playlist.snippet.title,
      channelTile: playlist.snippet.channelTitle,
      channelOrOwner: playlist.snippet.channelTitle,
      description: playlist.snippet.description || "",
      itemCount: playlist.contentDetails.itemCount,
      url: `https://www.youtube.com/playlist?list=${playlist.id}`,
    };
  }

  async getPlaylistItems(playlistId: string, accessToken: string): Promise<YouTubeVideo[]> {
    const videos: YouTubeVideo[] = [];
    let pageToken: string | undefined;

    do {
      const params = new URLSearchParams({
        part: "snippet",
        playlistId: playlistId,
        maxResults: "50",
      });

      if (pageToken) {
        params.append("pageToken", pageToken);
      }

      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?${params}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      if (!response.ok) {
        throw new AppError(ERRORS.PLAYLIST_NOT_FOUND);
      }

      const data = (await response.json()) as YouTubePlaylistItemsResponse;

      for (const item of data.items || []) {
        videos.push({
          videoId: item.snippet.resourceId.videoId,
          title: item.snippet.title,
          channelTitle: item.snippet.channelTitle || "Unknown",
          videoOwnerChannelTitle:
            item.snippet.videoOwnerChannelTitle || item.snippet.channelTitle || "Unknown",
        });
      }

      pageToken = data.nextPageToken;
    } while (pageToken);

    return videos;
  }

  async getPlaylistTracks(playlistId: string, accessToken: string): Promise<UnifiedTrack[]> {
    const items = await this.getPlaylistItems(playlistId, accessToken);
    return items.map((video) => {
      const parsed = MusicMatchingService.cleanYouTubeTitle(video.title);
      return {
        id: video.videoId,
        uri: `https://www.youtube.com/watch?v=${video.videoId}`,
        title: parsed.title || video.title,
        artist: parsed.artist || video.videoOwnerChannelTitle || video.channelTitle,
        channelOrOwner: video.videoOwnerChannelTitle || video.channelTitle,
        externalUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
      };
    });
  }

  async searchTrack(
    query: TrackSearchQuery,
    accessToken: string
  ): Promise<UnifiedTrackMatch | null> {
    const searchQuery =
      query.rawQuery ||
      (query.artist && query.title
        ? `"${query.artist}" "${query.title}"`
        : [query.artist, query.title].filter(Boolean).join(" "));

    const params = new URLSearchParams({
      part: "snippet",
      type: "video",
      maxResults: "5",
      q: searchQuery,
    });

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      logger.error({ error: await response.text(), searchQuery }, "YouTube search failed");
      return null;
    }

    const data = (await response.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title: string;
          channelTitle: string;
          thumbnails?: { default?: { url: string } };
        };
      }>;
    };

    const items = data.items || [];
    if (items.length === 0) return null;

    let bestMatch: UnifiedTrackMatch | null = null;
    let bestScore = 0;

    for (const item of items) {
      const videoId = item.id?.videoId;
      const snippet = item.snippet;
      if (!videoId || !snippet) continue;

      const cleaned = MusicMatchingService.cleanYouTubeTitle(snippet.title);
      const titleScore = MusicMatchingService.similarity(
        query.title,
        cleaned.title || snippet.title
      );

      let artistScore = 0.5;
      if (query.artist) {
        const candidateArtist = cleaned.artist || snippet.channelTitle;
        artistScore = MusicMatchingService.similarity(query.artist, candidateArtist);
      }

      const totalScore = query.artist ? titleScore * 0.7 + artistScore * 0.3 : titleScore;

      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestMatch = {
          trackId: videoId,
          uri: `https://www.youtube.com/watch?v=${videoId}`,
          title: snippet.title,
          artist: snippet.channelTitle,
          matchScore: totalScore,
          imageUrl: snippet.thumbnails?.default?.url ?? null,
          externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
        };
      }
    }

    if (bestMatch && bestMatch.matchScore > 0.5) {
      return bestMatch;
    }

    return null;
  }

  async searchCandidates?(
    query: TrackSearchQuery,
    accessToken: string,
    limit: number = 8
  ): Promise<UnifiedTrackCandidate[]> {
    const searchQuery =
      query.rawQuery ||
      (query.artist && query.title
        ? `"${query.artist}" "${query.title}"`
        : [query.artist, query.title].filter(Boolean).join(" "));

    const params = new URLSearchParams({
      part: "snippet",
      type: "video",
      maxResults: String(limit),
      q: searchQuery,
    });

    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      return [];
    }

    const data = (await response.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: {
          title: string;
          channelTitle: string;
          thumbnails?: { default?: { url: string } };
        };
      }>;
    };

    const candidates: UnifiedTrackCandidate[] = [];
    for (const item of data.items || []) {
      const videoId = item.id?.videoId;
      const snippet = item.snippet;
      if (!videoId || !snippet) continue;

      const cleaned = MusicMatchingService.cleanYouTubeTitle(snippet.title);
      const titleScore = MusicMatchingService.similarity(
        query.title,
        cleaned.title || snippet.title
      );
      const artistScore = query.artist
        ? MusicMatchingService.similarity(
            query.artist,
            cleaned.artist || snippet.channelTitle
          )
        : 0.5;

      const matchScore = query.artist ? titleScore * 0.7 + artistScore * 0.3 : titleScore;

      candidates.push({
        trackId: videoId,
        uri: `https://www.youtube.com/watch?v=${videoId}`,
        title: snippet.title,
        artist: snippet.channelTitle,
        album: "YouTube Video",
        matchScore: Math.round(matchScore * 100) / 100,
        imageUrl: snippet.thumbnails?.default?.url ?? null,
        externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      });
    }

    return candidates.sort((a, b) => b.matchScore - a.matchScore);
  }

  async createPlaylist(
    paramsOrName: CreatePlaylistParams | string,
    accessToken: string,
    _accountId?: string,
    description?: string
  ): Promise<string> {
    const title = typeof paramsOrName === "string" ? paramsOrName : paramsOrName.name;
    const desc =
      typeof paramsOrName === "string"
        ? description || "Synced by Harmonia.io"
        : paramsOrName.description || "Synced by Harmonia.io";
    const isPublic = typeof paramsOrName === "string" ? false : (paramsOrName.isPublic ?? false);

    const response = await fetch(
      "https://www.googleapis.com/youtube/v3/playlists?part=snippet,status",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: {
            title,
            description: desc,
          },
          status: {
            privacyStatus: isPublic ? "public" : "private",
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to create YouTube playlist: ${await response.text()}`);
    }

    const data = (await response.json()) as { id: string };
    return data.id;
  }

  async addTracksToPlaylist(
    playlistId: string,
    trackIdentifiers: string[],
    accessToken: string
  ): Promise<void> {
    for (const idOrUrl of trackIdentifiers) {
      const videoId = this.extractVideoId(idOrUrl);
      if (!videoId) continue;

      try {
        const response = await fetch(
          "https://www.googleapis.com/youtube/v3/playlistItems?part=snippet",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${accessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              snippet: {
                playlistId,
                resourceId: {
                  kind: "youtube#video",
                  videoId,
                },
              },
            }),
          }
        );

        if (!response.ok) {
          logger.warn(
            { error: await response.text(), videoId, playlistId },
            "Failed to add video to YouTube playlist"
          );
        }
      } catch (err) {
        logger.error({ err, videoId }, "Exception adding video to YouTube playlist");
      }

      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }

  private extractVideoId(input: string): string | null {
    const trimmed = input.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      return trimmed;
    }
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
    );
    return match?.[1] ?? null;
  }
}
