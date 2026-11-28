import { IMusicPlatformClient } from "@/application/ports/music/IMusicPlatformClient";
import { MusicPlatformClientRegistry } from "@/infrastructure/client/MusicPlatformClientRegistry";
import { ServiceProvider } from "@harmonia/shared";

describe("MusicPlatformClientRegistry", () => {
  let registry: MusicPlatformClientRegistry;
  let mockGoogleClient: IMusicPlatformClient;
  let mockSpotifyClient: IMusicPlatformClient;

  beforeEach(() => {
    mockGoogleClient = {
      provider: ServiceProvider.GOOGLE,
      getPlaylistInfo: jest.fn(),
      getPlaylistTracks: jest.fn(),
      searchTrack: jest.fn(),
      createPlaylist: jest.fn(),
      addTracksToPlaylist: jest.fn(),
    };

    mockSpotifyClient = {
      provider: ServiceProvider.SPOTIFY,
      getPlaylistInfo: jest.fn(),
      getPlaylistTracks: jest.fn(),
      searchTrack: jest.fn(),
      createPlaylist: jest.fn(),
      addTracksToPlaylist: jest.fn(),
    };

    registry = new MusicPlatformClientRegistry({
      [ServiceProvider.GOOGLE]: mockGoogleClient,
      [ServiceProvider.SPOTIFY]: mockSpotifyClient,
    });
  });

  it("should return registered client for provider", () => {
    expect(registry.getClient(ServiceProvider.GOOGLE)).toBe(mockGoogleClient);
    expect(registry.getClient(ServiceProvider.SPOTIFY)).toBe(mockSpotifyClient);
  });

  it("should throw error for unregistered provider", () => {
    expect(() => registry.getClient("deezer" as any)).toThrow(
      "Music client not registered for provider: deezer"
    );
  });

  it("should dynamically register a new client", () => {
    const mockDeezerClient = {
      provider: "deezer" as any,
    } as IMusicPlatformClient;

    registry.registerClient("deezer" as any, mockDeezerClient);
    expect(registry.getClient("deezer" as any)).toBe(mockDeezerClient);
  });
});
