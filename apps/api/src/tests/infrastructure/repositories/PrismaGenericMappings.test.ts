import { PrismaPlaylistRepository } from "@/infrastructure/db/prisma/repositories/PrismaPlaylistRepository";
import { PrismaTrackRepository } from "@/infrastructure/db/prisma/repositories/PrismaTrackRepository";
import { ServiceProvider } from "@harmonia/shared";

describe("Generic Platform Mappings in Repositories", () => {
  let mockPrisma: any;
  let trackRepo: PrismaTrackRepository;
  let playlistRepo: PrismaPlaylistRepository;

  beforeEach(() => {
    mockPrisma = {
      track: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      trackPlatformMapping: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      syncedPlaylist: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      playlistPlatformMapping: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    };

    trackRepo = new PrismaTrackRepository(mockPrisma);
    playlistRepo = new PrismaPlaylistRepository(mockPrisma);
  });

  describe("PrismaTrackRepository", () => {
    it("should find track by platform external id via trackPlatformMapping", async () => {
      mockPrisma.trackPlatformMapping.findUnique.mockResolvedValueOnce({
        trackId: "track-123",
        provider: ServiceProvider.SPOTIFY,
        externalId: "spotify-ext-1",
        track: {
          id: "track-123",
          youtubeVideoId: "yt-1",
          youtubeTitle: "Title",
          matchScore: 0.9,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      const track = await trackRepo.findByPlatformExternalId(
        ServiceProvider.SPOTIFY,
        "spotify-ext-1"
      );

      expect(track).not.toBeNull();
      expect(track?.id).toBe("track-123");
      expect(mockPrisma.trackPlatformMapping.findUnique).toHaveBeenCalledWith({
        where: {
          provider_externalId: {
            provider: ServiceProvider.SPOTIFY,
            externalId: "spotify-ext-1",
          },
        },
        include: { track: true },
      });
    });

    it("should fallback to legacy column if mapping does not exist yet", async () => {
      mockPrisma.trackPlatformMapping.findUnique.mockResolvedValueOnce(null);
      mockPrisma.track.findUnique.mockResolvedValueOnce({
        id: "track-legacy",
        youtubeVideoId: "yt-fallback",
        youtubeTitle: "Title",
        matchScore: 0.9,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const track = await trackRepo.findByPlatformExternalId(
        ServiceProvider.GOOGLE,
        "yt-fallback"
      );

      expect(track?.id).toBe("track-legacy");
    });

    it("should upsert platform mapping using addOrUpdatePlatformMapping", async () => {
      mockPrisma.trackPlatformMapping.upsert.mockResolvedValueOnce({});

      await trackRepo.addOrUpdatePlatformMapping("track-123", {
        provider: ServiceProvider.APPLE_MUSIC,
        externalId: "am-track-99",
        title: "Apple Track",
        artist: "Artist",
      });

      expect(mockPrisma.trackPlatformMapping.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            provider_externalId: {
              provider: ServiceProvider.APPLE_MUSIC,
              externalId: "am-track-99",
            },
          },
          create: expect.objectContaining({
            trackId: "track-123",
            provider: ServiceProvider.APPLE_MUSIC,
            externalId: "am-track-99",
          }),
        })
      );
    });
  });

  describe("PrismaPlaylistRepository", () => {
    it("should find playlist by platform external id via playlistPlatformMapping", async () => {
      mockPrisma.playlistPlatformMapping.findUnique.mockResolvedValueOnce({
        playlistId: "pl-123",
        provider: ServiceProvider.SPOTIFY,
        externalId: "sp-ext-pl-1",
        playlist: {
          id: "pl-123",
          userId: "user-1",
          youtubePlaylistId: "yt-pl",
          youtubeUrl: "yt-url",
          spotifyPlaylistId: "sp-ext-pl-1",
          spotifyUrl: "sp-url",
          syncStatus: "completed",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });

      const playlist = await playlistRepo.findByPlatformExternalId(
        "user-1",
        ServiceProvider.SPOTIFY,
        "sp-ext-pl-1"
      );

      expect(playlist).not.toBeNull();
      expect(playlist?.id).toBe("pl-123");
    });

    it("should upsert playlist platform mapping using addOrUpdatePlatformMapping", async () => {
      mockPrisma.playlistPlatformMapping.upsert.mockResolvedValueOnce({});

      await playlistRepo.addOrUpdatePlatformMapping("pl-123", {
        provider: ServiceProvider.DEEZER,
        externalId: "dz-playlist-77",
        title: "Deezer Playlist",
      });

      expect(mockPrisma.playlistPlatformMapping.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            provider_externalId: {
              provider: ServiceProvider.DEEZER,
              externalId: "dz-playlist-77",
            },
          },
          create: expect.objectContaining({
            playlistId: "pl-123",
            provider: ServiceProvider.DEEZER,
            externalId: "dz-playlist-77",
          }),
        })
      );
    });
  });
});
