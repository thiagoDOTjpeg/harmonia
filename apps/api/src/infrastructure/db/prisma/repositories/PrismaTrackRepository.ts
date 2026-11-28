import { PrismaClient } from '@prisma/client';
import { ITrackRepository } from '../../../../application/repositories/ITrackRepository';
import { Track } from '../../../../domain/entities/Track';
import { ServiceProvider } from '@harmonia/shared';

export class PrismaTrackRepository implements ITrackRepository {
  constructor(private readonly prisma: PrismaClient) { }

  private toDomain(prismaTrack: any): Track {
    return new Track(
      prismaTrack.id,
      prismaTrack.youtubeVideoId,
      prismaTrack.youtubeTitle,
      prismaTrack.youtubeChannel,
      prismaTrack.spotifyTrackId,
      prismaTrack.spotifyUri,
      prismaTrack.spotifyArtist,
      prismaTrack.spotifyAlbum,
      prismaTrack.matchScore,
      prismaTrack.matchedAt,
      prismaTrack.matchSource,
      prismaTrack.isOfficialVideo,
      prismaTrack.isVisualizer,
      prismaTrack.isLive,
      prismaTrack.aiConfidence,
      prismaTrack.createdAt,
      prismaTrack.updatedAt,
    );
  }

  async findManyByYoutubeIds(inputs: string[]): Promise<Track[]> {
    const tracks = await this.prisma.track.findMany({
      where: { youtubeVideoId: { in: inputs } }
    });
    return tracks.map((track) => this.toDomain(track));
  }

  async findById(id: string): Promise<Track | null> {
    const track = await this.prisma.track.findUnique({
      where: { id },
    });
    return track ? this.toDomain(track) : null;
  }

  async findByYoutubeVideoId(youtubeVideoId: string): Promise<Track | null> {
    const track = await this.prisma.track.findUnique({
      where: { youtubeVideoId },
    });
    return track ? this.toDomain(track) : null;
  }

  async findByPlatformExternalId(provider: ServiceProvider, externalId: string): Promise<Track | null> {
    const mapping = await this.prisma.trackPlatformMapping.findUnique({
      where: {
        provider_externalId: {
          provider,
          externalId,
        },
      },
      include: { track: true },
    });

    if (mapping?.track) {
      return this.toDomain(mapping.track);
    }

    if (provider === ServiceProvider.GOOGLE) {
      return this.findByYoutubeVideoId(externalId);
    }

    if (provider === ServiceProvider.SPOTIFY) {
      const track = await this.prisma.track.findUnique({
        where: { spotifyTrackId: externalId },
      });
      return track ? this.toDomain(track) : null;
    }

    return null;
  }

  async addOrUpdatePlatformMapping(trackId: string, input: {
    provider: ServiceProvider;
    externalId: string;
    uri?: string | null;
    title?: string | null;
    artist?: string | null;
    album?: string | null;
    matchScore?: number | null;
    rawMetadata?: any;
  }): Promise<void> {
    await this.prisma.trackPlatformMapping.upsert({
      where: {
        provider_externalId: {
          provider: input.provider,
          externalId: input.externalId,
        },
      },
      create: {
        trackId,
        provider: input.provider,
        externalId: input.externalId,
        uri: input.uri ?? null,
        title: input.title ?? null,
        artist: input.artist ?? null,
        album: input.album ?? null,
        matchScore: input.matchScore ?? null,
        matchedAt: new Date(),
        rawMetadata: input.rawMetadata ?? null,
      },
      update: {
        trackId,
        uri: input.uri ?? null,
        title: input.title ?? null,
        artist: input.artist ?? null,
        album: input.album ?? null,
        matchScore: input.matchScore ?? null,
        matchedAt: new Date(),
        rawMetadata: input.rawMetadata ?? null,
      },
    });
  }

  async create(input: {
    youtubeVideoId: string;
    youtubeTitle: string;
    youtubeChannel: string | null;
    spotifyTrackId?: string | null;
    spotifyUri?: string | null;
    spotifyArtist?: string | null;
    spotifyAlbum?: string | null;
    matchScore?: number;
    matchSource?: string | null;
  }): Promise<Track> {
    const track = await this.prisma.track.create({
      data: {
        youtubeVideoId: input.youtubeVideoId,
        youtubeTitle: input.youtubeTitle,
        youtubeChannel: input.youtubeChannel,
        spotifyTrackId: input.spotifyTrackId ?? null,
        spotifyUri: input.spotifyUri ?? null,
        spotifyArtist: input.spotifyArtist ?? null,
        spotifyAlbum: input.spotifyAlbum ?? null,
        matchScore: input.matchScore ?? 0,
        matchedAt: input.spotifyTrackId ? new Date() : null,
        matchSource: input.matchSource ?? null,
      },
    });

    try {
      await this.addOrUpdatePlatformMapping(track.id, {
        provider: ServiceProvider.GOOGLE,
        externalId: input.youtubeVideoId,
        title: input.youtubeTitle,
        artist: input.youtubeChannel,
      });

      if (input.spotifyTrackId) {
        await this.addOrUpdatePlatformMapping(track.id, {
          provider: ServiceProvider.SPOTIFY,
          externalId: input.spotifyTrackId,
          uri: input.spotifyUri,
          artist: input.spotifyArtist,
          album: input.spotifyAlbum,
          matchScore: input.matchScore,
        });
      }
    } catch (e) {
      // Ignored if mappings table isn't migrated yet or non-fatal
    }

    return this.toDomain(track);
  }

  async updateSpotifyMatch(trackId: string, input: {
    spotifyTrackId: string;
    spotifyUri: string;
    spotifyArtist: string | null;
    spotifyAlbum: string | null;
    matchScore: number;
    matchSource: string;
  }): Promise<Track> {
    const existingWithSpotifyId = await this.prisma.track.findUnique({
      where: { spotifyTrackId: input.spotifyTrackId },
    });

    if (existingWithSpotifyId && existingWithSpotifyId.id !== trackId) {
      await this.prisma.track.update({
        where: { id: existingWithSpotifyId.id },
        data: {
          spotifyTrackId: null,
          spotifyUri: null,
          spotifyArtist: null,
          spotifyAlbum: null,
          matchScore: 0,
          matchedAt: null,
          matchSource: null,
        },
      });
    }

    const track = await this.prisma.track.update({
      where: { id: trackId },
      data: {
        spotifyTrackId: input.spotifyTrackId,
        spotifyUri: input.spotifyUri,
        spotifyArtist: input.spotifyArtist,
        spotifyAlbum: input.spotifyAlbum,
        matchScore: input.matchScore,
        matchSource: input.matchSource,
        matchedAt: new Date(),
      },
    });

    try {
      await this.addOrUpdatePlatformMapping(trackId, {
        provider: ServiceProvider.SPOTIFY,
        externalId: input.spotifyTrackId,
        uri: input.spotifyUri,
        artist: input.spotifyArtist,
        album: input.spotifyAlbum,
        matchScore: input.matchScore,
      });
    } catch (e) {
      // Non-fatal
    }

    return this.toDomain(track);
  }
}
