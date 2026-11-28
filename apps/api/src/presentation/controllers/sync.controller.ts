import { StartSyncPlaylistPayload } from '@/application/use_cases/sync/StartSyncPlaylistUseCase';
import { StartYoutubePlaylistToSpotifySyncPayload } from '@/application/use_cases/sync/StartYoutubePlaylistToSpotifySyncUseCase';
import { logger } from '@/infrastructure/logger';
import { makeEnsureValidConnectionsUseCase } from '@/main/factories/service-connection.factory';
import {
  makeStartSyncPlaylistUseCase,
  makeStartYoutubePlaylistToSpotifySyncUseCase,
  makeSyncMusicService,
} from '@/main/factories/sync.factory';
import { baseSyncPlaylistSchema, createSyncPlaylistSchema, ServiceProvider } from '@harmonia/shared';
import { NextFunction, Request, Response } from 'express';
import { User } from '../../domain/entities/User';
import { AuthMiddleware } from '../../infrastructure/http/express/middlewares/AuthMiddleware';

export class SyncController {
  static async syncPlaylist(req: Request, res: Response, next: NextFunction) {
    try {
      const bodyParsed = createSyncPlaylistSchema.parse(req.body);
      const user = (await AuthMiddleware.getAuthenticatedUser(req, res)) as User;

      const connections = await makeEnsureValidConnectionsUseCase().execute(user.id);

      const isGenericOrBidirectional =
        (bodyParsed.sourceProvider && bodyParsed.sourceProvider !== ServiceProvider.GOOGLE) ||
        (bodyParsed.targetProvider && bodyParsed.targetProvider !== ServiceProvider.SPOTIFY) ||
        bodyParsed.direction === 'two_way' ||
        Boolean(bodyParsed.sourcePlaylistId);

      if (isGenericOrBidirectional) {
        const payload: StartSyncPlaylistPayload = {
          connections,
          userId: user.id,
          sourceProvider: bodyParsed.sourceProvider,
          targetProvider: bodyParsed.targetProvider,
          sourcePlaylistId: bodyParsed.sourcePlaylistId || bodyParsed.youtubePlaylistId,
          youtubePlaylistId: bodyParsed.youtubePlaylistId,
          direction: bodyParsed.direction,
          priority: bodyParsed.priority,
        };

        const useCase = makeStartSyncPlaylistUseCase();
        const result = await useCase.execute(payload);
        return res.json(result);
      }

      const payload: StartYoutubePlaylistToSpotifySyncPayload = {
        connections,
        userId: user.id,
        youtubePlaylistId: bodyParsed.youtubePlaylistId!,
        priority: bodyParsed.priority,
      };

      const useCase = makeStartYoutubePlaylistToSpotifySyncUseCase();
      const result = await useCase.execute(payload);

      return res.json(result);
    } catch (error) {
      logger.error({ err: error }, 'Sync playlist error');
      next(error);
    }
  }

  static async retrySync(req: Request, res: Response, next: NextFunction) {
    try {
      const queryParsed = baseSyncPlaylistSchema.parse(req.params);
      const service = makeSyncMusicService();
      const result = await service.retrySync(queryParsed);

      return res.json(result);
    } catch (error) {
      logger.error({ err: error }, 'Retry sync error');
      next(error);
    }
  }
}