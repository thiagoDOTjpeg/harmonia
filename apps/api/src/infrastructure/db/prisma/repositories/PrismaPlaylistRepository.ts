import { UserPlaylist } from '@/domain/entities/UserPlaylist';
import { PrismaClient } from '@prisma/client';
import { IPlaylistRepository } from '../../../../application/repositories/IPlaylistRepository';
import { SyncedPlaylist } from '../../../../domain/entities/SyncedPlaylist';
import { UserPlaylistsMapper } from '../mapper/UserPlaylistsMapper';
import { ServiceProvider } from '@harmonia/shared';

export class PrismaPlaylistRepository implements IPlaylistRepository {
  constructor(private readonly prisma: PrismaClient) { }

  private toDomain(prismaPlaylist: any): SyncedPlaylist {
    return new SyncedPlaylist(
      prismaPlaylist.id,
      prismaPlaylist.userId,
      prismaPlaylist.youtubePlaylistId,
      prismaPlaylist.youtubeUrl,
      prismaPlaylist.youtubeTitle,
      prismaPlaylist.spotifyPlaylistId,
      prismaPlaylist.spotifyUrl,
      prismaPlaylist.spotifyTitle,
      prismaPlaylist.syncStatus,
      prismaPlaylist.lastSyncedAt,
      prismaPlaylist.createdAt,
      prismaPlaylist.updatedAt,
    );
  }

  async findById(id: string): Promise<SyncedPlaylist | null> {
    const playlist = await this.prisma.syncedPlaylist.findUnique({
      where: { id },
    });
    return playlist ? this.toDomain(playlist) : null;
  }

  async findByYoutubePlaylistId(userId: string, youtubePlaylistId: string): Promise<SyncedPlaylist | null> {
    const playlist = await this.prisma.syncedPlaylist.findFirst({
      where: {
        userId: userId,
        youtubePlaylistId: youtubePlaylistId,
      },
    });
    return playlist ? this.toDomain(playlist) : null;
  }

  async findByPlatformExternalId(
    userId: string,
    provider: ServiceProvider,
    externalId: string
  ): Promise<SyncedPlaylist | null> {
    const mapping = await this.prisma.playlistPlatformMapping.findUnique({
      where: {
        provider_externalId: {
          provider,
          externalId,
        },
      },
      include: { playlist: true },
    });

    if (mapping?.playlist && mapping.playlist.userId === userId) {
      return this.toDomain(mapping.playlist);
    }

    if (provider === ServiceProvider.GOOGLE) {
      return this.findByYoutubePlaylistId(userId, externalId);
    }

    return null;
  }

  async addOrUpdatePlatformMapping(
    playlistId: string,
    input: {
      provider: ServiceProvider;
      externalId: string;
      url?: string | null;
      title?: string | null;
    }
  ): Promise<void> {
    await this.prisma.playlistPlatformMapping.upsert({
      where: {
        provider_externalId: {
          provider: input.provider,
          externalId: input.externalId,
        },
      },
      create: {
        playlistId,
        provider: input.provider,
        externalId: input.externalId,
        url: input.url ?? null,
        title: input.title ?? null,
      },
      update: {
        playlistId,
        url: input.url ?? null,
        title: input.title ?? null,
      },
    });
  }

  async findByUserId(userId: string): Promise<SyncedPlaylist[]> {
    const playlists = await this.prisma.syncedPlaylist.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return playlists.map(p => this.toDomain(p));
  }

  async findByUserIdView(userId: string): Promise<UserPlaylist[]> {
    const playlists = await this.prisma.userPlaylists.findMany({
      where: { userId },
    });
    return playlists.map(p => UserPlaylistsMapper.toDomain(p));
  }

  async create(input: {
    userId: string;
    youtubePlaylistId: string;
    youtubeUrl: string;
    youtubeTitle: string | null;
    spotifyPlaylistId: string;
    spotifyUrl: string;
    spotifyTitle: string | null;
  }): Promise<SyncedPlaylist> {
    const playlist = await this.prisma.syncedPlaylist.create({
      data: {
        userId: input.userId,
        youtubePlaylistId: input.youtubePlaylistId,
        youtubeUrl: input.youtubeUrl,
        youtubeTitle: input.youtubeTitle,
        spotifyPlaylistId: input.spotifyPlaylistId,
        spotifyUrl: input.spotifyUrl,
        spotifyTitle: input.spotifyTitle,
        syncStatus: 'pending',
      },
    });

    try {
      await this.addOrUpdatePlatformMapping(playlist.id, {
        provider: ServiceProvider.GOOGLE,
        externalId: input.youtubePlaylistId,
        url: input.youtubeUrl,
        title: input.youtubeTitle,
      });

      await this.addOrUpdatePlatformMapping(playlist.id, {
        provider: ServiceProvider.SPOTIFY,
        externalId: input.spotifyPlaylistId,
        url: input.spotifyUrl,
        title: input.spotifyTitle,
      });
    } catch (e) {
      // Ignored if table not migrated or non-fatal
    }

    return this.toDomain(playlist);
  }

  async updateSyncStatus(id: string, input: {
    status: string;
    lastSyncedAt: Date;
  }): Promise<SyncedPlaylist> {
    const playlist = await this.prisma.syncedPlaylist.update({
      where: { id },
      data: {
        syncStatus: input.status,
        lastSyncedAt: input.lastSyncedAt,
      },
    });
    return this.toDomain(playlist);
  }

  async delete(id: string): Promise<void> {
    await this.prisma.syncedPlaylist.delete({
      where: { id },
    });
  }

  async findByIdWithTracks(playlistId: string): Promise<any | null> {
    return await this.prisma.syncedPlaylist.findUnique({
      where: { id: playlistId },
      include: {
        playlistTracks: {
          include: {
            track: true,
          },
          orderBy: { position: 'asc' },
        },
      },
    });
  }
}
