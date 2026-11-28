import { IMusicPlatformClientRegistry } from "@/application/ports/music/IMusicPlatformClientRegistry";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { IPlaylistTrackRepository } from "@/application/repositories/IPlaylistTrackRepository";
import { ITrackRepository } from "@/application/repositories/ITrackRepository";
import { Track } from "@/domain/entities/Track";
import { MusicMatchingService } from "@/domain/services/MusicMatchingService";
import { ILogger } from "@/infrastructure/logger";
import { SyncPlaylistJobData, SyncResult } from "@/types/sync-job";
import { ServiceProvider } from "@harmonia/shared";

export class GenericSyncPlaylistUseCase {
  constructor(
    private readonly clientRegistry: IMusicPlatformClientRegistry,
    private readonly playlistRepository: IPlaylistRepository,
    private readonly trackRepository: ITrackRepository,
    private readonly playlistTrackRepository: IPlaylistTrackRepository,
    private readonly logger: ILogger
  ) {}

  async execute(data: SyncPlaylistJobData): Promise<SyncResult> {
    const startTime = Date.now();

    const sourceProvider = data.sourceProvider || ServiceProvider.GOOGLE;
    const targetProvider = data.targetProvider || ServiceProvider.SPOTIFY;
    const direction = data.direction || "one_way";

    const sourcePlaylistId = data.sourcePlaylistId || data.youtubePlaylistId!;
    const sourceAccessToken =
      data.sourceAccessToken ||
      (sourceProvider === ServiceProvider.GOOGLE
        ? data.googleAccessToken
        : data.spotifyAccessToken)!;
    const targetAccessToken =
      data.targetAccessToken ||
      (targetProvider === ServiceProvider.SPOTIFY
        ? data.spotifyAccessToken
        : data.googleAccessToken)!;
    const targetAccountId =
      data.targetAccountId ||
      (targetProvider === ServiceProvider.SPOTIFY ? data.spotifyUserId : undefined);

    this.logger.info(
      {
        userId: data.userId,
        sourceProvider,
        targetProvider,
        sourcePlaylistId,
        direction,
      },
      "Starting generic playlist sync"
    );

    const sourceClient = this.clientRegistry.getClient(sourceProvider);
    const targetClient = this.clientRegistry.getClient(targetProvider);

    const sourceInfo = await sourceClient.getPlaylistInfo(
      sourcePlaylistId,
      sourceAccessToken
    );
    const sourceTracks = await sourceClient.getPlaylistTracks(
      sourcePlaylistId,
      sourceAccessToken
    );

    this.logger.info(
      { trackCount: sourceTracks.length, title: sourceInfo.title },
      "Source playlist tracks fetched"
    );

    let targetPlaylistId = data.targetPlaylistId;
    let syncedPlaylist =
      sourceProvider === ServiceProvider.GOOGLE
        ? await this.playlistRepository.findByYoutubePlaylistId(
            data.userId,
            sourcePlaylistId
          )
        : null;

    if (!targetPlaylistId && syncedPlaylist) {
      targetPlaylistId =
        targetProvider === ServiceProvider.SPOTIFY
          ? syncedPlaylist.spotifyPlaylistId
          : undefined;
    }

    if (!targetPlaylistId) {
      targetPlaylistId = await targetClient.createPlaylist(
        {
          name: sourceInfo.title,
          description:
            sourceInfo.description ||
            `Synced from ${sourceProvider} by Harmonia.io`,
          isPublic: false,
        },
        targetAccessToken,
        targetAccountId
      );

      this.logger.info({ targetPlaylistId, targetProvider }, "Target playlist created");

      if (
        sourceProvider === ServiceProvider.GOOGLE &&
        targetProvider === ServiceProvider.SPOTIFY
      ) {
        syncedPlaylist = await this.playlistRepository.create({
          userId: data.userId,
          youtubePlaylistId: sourcePlaylistId,
          youtubeUrl: `https://www.youtube.com/playlist?list=${sourcePlaylistId}`,
          youtubeTitle: sourceInfo.title,
          spotifyPlaylistId: targetPlaylistId,
          spotifyUrl: `https://open.spotify.com/playlist/${targetPlaylistId}`,
          spotifyTitle: sourceInfo.title,
        });
      }
    }

    let syncedCount = 0;
    let failedCount = 0;
    let duplicateCount = 0;
    let newTracksCount = 0;

    const matchedTargetUris: string[] = [];
    const matchedTrackIds = new Set<string>();

    for (let i = 0; i < sourceTracks.length; i++) {
      const sourceTrack = sourceTracks[i];

      try {
        const searchQuery = MusicMatchingService.buildSearchQuery(
          sourceTrack,
          targetProvider
        );

        const match = await targetClient.searchTrack(
          searchQuery,
          targetAccessToken
        );

        if (!match || match.matchScore < 0.6) {
          this.logger.warn(
            { title: sourceTrack.title, artist: sourceTrack.artist },
            "No good match on target platform"
          );
          failedCount++;
          continue;
        }

        if (matchedTrackIds.has(match.trackId)) {
          duplicateCount++;
          continue;
        }

        matchedTrackIds.add(match.trackId);
        matchedTargetUris.push(match.uri || match.trackId);
        syncedCount++;
        newTracksCount++;

        // Persist mapping if between Google and Spotify
        if (
          syncedPlaylist &&
          sourceProvider === ServiceProvider.GOOGLE &&
          targetProvider === ServiceProvider.SPOTIFY
        ) {
          let dbTrack = await this.trackRepository.findByYoutubeId?.(
            sourceTrack.id
          );
          if (!dbTrack) {
            dbTrack = await this.trackRepository.create({
              youtubeVideoId: sourceTrack.id,
              youtubeTitle: sourceTrack.title,
              youtubeChannel: sourceTrack.channelOrOwner,
            });
          }

          if (!dbTrack.hasSpotifyMatch()) {
            dbTrack = await this.trackRepository.updateSpotifyMatch(dbTrack.id, {
              spotifyTrackId: match.trackId,
              spotifyUri: match.uri,
              spotifyArtist: match.artist,
              spotifyAlbum: match.album,
              matchScore: match.matchScore,
              matchSource: "auto",
            });
          }

          try {
            await this.playlistTrackRepository.create({
              playlistId: syncedPlaylist.id,
              trackId: dbTrack.id,
              position: i,
              status: "synced",
            });
          } catch (e: any) {
            // Already added or duplicate in playlist
          }
        }
      } catch (err) {
        this.logger.error({ err, sourceTrackId: sourceTrack.id }, "Error syncing track");
        failedCount++;
      }
    }

    if (matchedTargetUris.length > 0 && targetPlaylistId) {
      this.logger.info(
        { tracksToAdd: matchedTargetUris.length, targetPlaylistId },
        "Adding tracks to target playlist"
      );
      await targetClient.addTracksToPlaylist(
        targetPlaylistId,
        matchedTargetUris,
        targetAccessToken,
        targetAccountId
      );
    }

    // Bidirectional sync: sync back any missing tracks from target into source
    if (direction === "two_way" && targetPlaylistId) {
      this.logger.info("Executing reverse sync (target -> source)");
      try {
        const targetTracks = await targetClient.getPlaylistTracks(
          targetPlaylistId,
          targetAccessToken
        );

        const sourceTrackTitleSet = new Set(
          sourceTracks.map((t) => MusicMatchingService.normalize(t.title))
        );

        const reverseUrisToAdd: string[] = [];
        for (const targetTrack of targetTracks) {
          const normTitle = MusicMatchingService.normalize(targetTrack.title);
          if (sourceTrackTitleSet.has(normTitle)) continue;

          const reverseQuery = MusicMatchingService.buildSearchQuery(
            targetTrack,
            sourceProvider
          );
          const reverseMatch = await sourceClient.searchTrack(
            reverseQuery,
            sourceAccessToken
          );

          if (reverseMatch && reverseMatch.matchScore >= 0.6) {
            reverseUrisToAdd.push(reverseMatch.uri || reverseMatch.trackId);
          }
        }

        if (reverseUrisToAdd.length > 0) {
          this.logger.info(
            { count: reverseUrisToAdd.length },
            "Adding missing tracks to source playlist"
          );
          await sourceClient.addTracksToPlaylist(
            sourcePlaylistId,
            reverseUrisToAdd,
            sourceAccessToken
          );
        }
      } catch (err) {
        this.logger.error({ err }, "Error during reverse sync step");
      }
    }

    const finalStatus: "completed" | "partial" | "failed" =
      failedCount === 0
        ? "completed"
        : failedCount === sourceTracks.length
        ? "failed"
        : "partial";

    if (syncedPlaylist) {
      await this.playlistRepository.updateSyncStatus(syncedPlaylist.id, {
        status: finalStatus,
        lastSyncedAt: new Date(),
      });
    }

    const duration = Date.now() - startTime;

    this.logger.info(
      {
        syncedTracks: syncedCount,
        failedTracks: failedCount,
        duplicates: duplicateCount,
        durationMs: duration,
      },
      "Generic sync completed"
    );

    return {
      playlistId: syncedPlaylist?.id || targetPlaylistId || sourcePlaylistId,
      totalTracks: sourceTracks.length,
      syncedTracks: syncedCount,
      failedTracks: failedCount,
      newTracks: newTracksCount,
      duplicates: duplicateCount,
      status: finalStatus,
      duration,
    };
  }
}
