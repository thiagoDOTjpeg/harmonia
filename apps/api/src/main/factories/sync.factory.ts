import { SyncMusicService } from "@/application/services/SyncMusicService";
import { GenericSyncPlaylistUseCase } from "@/application/use_cases/sync/GenericSyncPlaylistUseCase";
import { StartSyncPlaylistUseCase } from "@/application/use_cases/sync/StartSyncPlaylistUseCase";
import { StartYoutubePlaylistToSpotifySyncUseCase } from "@/application/use_cases/sync/StartYoutubePlaylistToSpotifySyncUseCase";
import { AESSerializer } from "@/infrastructure/adapter/serializer/AESSerializer";
import { GoogleMusicClient } from "@/infrastructure/client/GoogleMusicClient";
import { MusicPlatformClientRegistry } from "@/infrastructure/client/MusicPlatformClientRegistry";
import { SpotifyMusicClient } from "@/infrastructure/client/SpotifyMusicClient";
import { AESTokenEncrypter } from "@/infrastructure/crypto/AESTokenEncrypter";
import { prisma } from "@/infrastructure/db/prisma/client";
import { PrismaPlaylistRepository } from "@/infrastructure/db/prisma/repositories/PrismaPlaylistRepository";
import { PrismaPlaylistTrackRepository } from "@/infrastructure/db/prisma/repositories/PrismaPlaylistTrackRepository";
import { PrismaTrackRepository } from "@/infrastructure/db/prisma/repositories/PrismaTrackRepository";
import { PinoLoggerAdapter } from "@/infrastructure/logger";
import { PlaylistSyncQueue } from "@/infrastructure/queue/PlaylistSyncQueue";
import { ServiceProvider } from "@harmonia/shared";
import { Container } from "@/main/container";
import { makeEnsureValidConnectionsUseCase } from "./service-connection.factory";

const makePlaylistSyncQueue = () => {
  return new PlaylistSyncQueue();
}

const makeIPlaylistRepository = () => {
  return new PrismaPlaylistRepository(prisma);
}

const makeIGoogleMusicClient = () => {
  return new GoogleMusicClient();
}

const makeISpotifyMusicClient = () => {
  return new SpotifyMusicClient();
}

const makeILogger = () => {
  return new PinoLoggerAdapter();
}

export const makeMusicPlatformClientRegistry = () => {
  return new MusicPlatformClientRegistry({
    [ServiceProvider.GOOGLE]: makeIGoogleMusicClient(),
    [ServiceProvider.SPOTIFY]: makeISpotifyMusicClient(),
  });
};

export const makeStartSyncPlaylistUseCase = () => {
  return new StartSyncPlaylistUseCase(
    makePlaylistSyncQueue(),
    makeIPlaylistRepository(),
    makeMusicPlatformClientRegistry(),
    makeILogger()
  );
};

export const makeGenericSyncPlaylistUseCase = () => {
  return new GenericSyncPlaylistUseCase(
    makeMusicPlatformClientRegistry(),
    makeIPlaylistRepository(),
    new PrismaTrackRepository(prisma),
    new PrismaPlaylistTrackRepository(prisma),
    makeILogger()
  );
};

export const makeStartYoutubePlaylistToSpotifySyncUseCase = () => {
  return new StartYoutubePlaylistToSpotifySyncUseCase(
    makePlaylistSyncQueue(),
    makeIPlaylistRepository(),
    makeIGoogleMusicClient(),
    makeILogger()
  );
}

export const makeSyncMusicService = () => {
  return Container.getSyncMusicService();
};

