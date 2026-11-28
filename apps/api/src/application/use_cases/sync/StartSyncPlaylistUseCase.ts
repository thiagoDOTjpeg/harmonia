import { IMusicPlatformClientRegistry } from "@/application/ports/music/IMusicPlatformClientRegistry";
import { IPlaylistRepository } from "@/application/repositories/IPlaylistRepository";
import { ServiceConnection } from "@/domain/entities/ServiceConnection";
import { ILogger } from "@/infrastructure/logger";
import { PlaylistSyncQueue } from "@/infrastructure/queue/PlaylistSyncQueue";
import { ERRORS } from "@/types/constant/errors";
import { PlaylistLimitExceededError, ServiceProvider } from "@harmonia/shared";

export interface StartSyncPlaylistPayload {
  userId: string;
  connections: Map<ServiceProvider, ServiceConnection>;
  sourceProvider?: ServiceProvider;
  targetProvider?: ServiceProvider;
  sourcePlaylistId?: string;
  youtubePlaylistId?: string;
  targetPlaylistId?: string;
  direction?: "one_way" | "two_way";
  priority?: number;
}

export class StartSyncPlaylistUseCase {
  private readonly MAX_ALLOWED_TRACKS = Number(process.env.PLAYLIST_MAX_SONGS);

  constructor(
    private readonly syncQueue: PlaylistSyncQueue,
    private readonly playlistRepository: IPlaylistRepository,
    private readonly clientRegistry: IMusicPlatformClientRegistry,
    private readonly logger: ILogger
  ) {}

  async execute(payload: StartSyncPlaylistPayload) {
    const sourceProvider = payload.sourceProvider || ServiceProvider.GOOGLE;
    const targetProvider = payload.targetProvider || ServiceProvider.SPOTIFY;
    const sourcePlaylistId = payload.sourcePlaylistId || payload.youtubePlaylistId;

    if (!sourcePlaylistId) {
      throw new Error("ID da playlist de origem é obrigatório");
    }

    const sourceConnection = payload.connections.get(sourceProvider);
    const targetConnection = payload.connections.get(targetProvider);

    if (!sourceConnection || !targetConnection) {
      throw new Error(ERRORS.SERVICE_CONNECTIONS_NOT_ACTIVE);
    }

    const sourceClient = this.clientRegistry.getClient(sourceProvider);
    const sourceInfo = await sourceClient.getPlaylistInfo(
      sourcePlaylistId,
      sourceConnection.accessToken
    );

    if (this.MAX_ALLOWED_TRACKS && sourceInfo.itemCount > this.MAX_ALLOWED_TRACKS) {
      throw new PlaylistLimitExceededError(
        `O limite para o MVP é de ${this.MAX_ALLOWED_TRACKS} músicas. Essa playlist tem ${sourceInfo.itemCount}.`
      );
    }

    let existingPlaylist = null;
    if (sourceProvider === ServiceProvider.GOOGLE) {
      existingPlaylist = await this.playlistRepository.findByYoutubePlaylistId(
        payload.userId,
        sourcePlaylistId
      );
    }

    const job = await this.syncQueue.addSyncJob({
      playlistId: existingPlaylist?.id || `temp-${Date.now()}`,
      userId: payload.userId,
      sourceProvider,
      targetProvider,
      sourcePlaylistId,
      targetPlaylistId: payload.targetPlaylistId,
      sourceAccessToken: sourceConnection.accessToken,
      targetAccessToken: targetConnection.accessToken,
      targetAccountId: targetConnection.providerAccountId ?? undefined,
      direction: payload.direction || "one_way",
      priority: payload.priority || 10,
      // Backward-compatibility fields
      youtubePlaylistId:
        sourceProvider === ServiceProvider.GOOGLE ? sourcePlaylistId : undefined,
      googleAccessToken:
        sourceProvider === ServiceProvider.GOOGLE
          ? sourceConnection.accessToken
          : targetConnection.accessToken,
      spotifyAccessToken:
        targetProvider === ServiceProvider.SPOTIFY
          ? targetConnection.accessToken
          : sourceConnection.accessToken,
      spotifyUserId:
        targetProvider === ServiceProvider.SPOTIFY
          ? targetConnection.providerAccountId || ""
          : sourceConnection.providerAccountId || "",
    });

    this.logger.info(
      {
        jobId: job.id,
        userId: payload.userId,
        sourcePlaylistId,
        sourceProvider,
        targetProvider,
        direction: payload.direction || "one_way",
      },
      "Sync job added to queue"
    );

    return {
      jobId: job.id,
      playlistId: existingPlaylist?.id,
      status: "pending",
      message: "Sincronização iniciada. Use /sync/status/:jobId para acompanhar",
    };
  }
}
