import { SpotifyMusicClient } from "@/infrastructure/client/SpotifyMusicClient";
import { ServiceProvider } from "@harmonia/shared";

describe("SpotifyMusicClient", () => {
  let client: SpotifyMusicClient;
  const originalFetch = global.fetch;

  beforeEach(() => {
    client = new SpotifyMusicClient();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe("getPlaylistInfo", () => {
    it("should fetch and normalize playlist info", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: "sp-pl-1",
          name: "My Awesome Playlist",
          description: "A great playlist",
          tracks: { total: 42 },
          external_urls: { spotify: "https://open.spotify.com/playlist/sp-pl-1" },
          owner: { display_name: "SpotifyUser" },
        }),
      });

      const info = await client.getPlaylistInfo("sp-pl-1", "test-token");

      expect(info).toEqual({
        id: "sp-pl-1",
        title: "My Awesome Playlist",
        description: "A great playlist",
        itemCount: 42,
        url: "https://open.spotify.com/playlist/sp-pl-1",
        channelOrOwner: "SpotifyUser",
      });
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.spotify.com/v1/playlists/sp-pl-1",
        expect.objectContaining({
          headers: { Authorization: "Bearer test-token" },
        })
      );
    });

    it("should throw error when playlist request fails", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        text: async () => "Not Found",
      });

      await expect(client.getPlaylistInfo("invalid-id", "test-token")).rejects.toThrow(
        "Failed to fetch Spotify playlist: Not Found"
      );
    });
  });

  describe("getPlaylistTracks", () => {
    it("should fetch tracks with pagination and normalize to UnifiedTrack[]", async () => {
      // First page
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              track: {
                id: "track-1",
                uri: "spotify:track:track-1",
                name: "Yellow",
                artists: [{ name: "Coldplay" }],
                album: { name: "Parachutes", images: [{ url: "https://img.com/1" }] },
                duration_ms: 269000,
                external_urls: { spotify: "https://open.spotify.com/track/track-1" },
                external_ids: { isrc: "GBAYE0000001" },
              },
            },
          ],
          next: "https://api.spotify.com/v1/playlists/sp-pl-1/tracks?offset=50&limit=50",
        }),
      });

      // Second page
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              track: {
                id: "track-2",
                uri: "spotify:track:track-2",
                name: "Fix You",
                artists: [{ name: "Coldplay" }],
                album: { name: "X&Y" },
                duration_ms: 295000,
              },
            },
            {
              // podcast/null item
              track: null,
            },
          ],
          next: null,
        }),
      });

      const tracks = await client.getPlaylistTracks("sp-pl-1", "test-token");

      expect(tracks).toHaveLength(2);
      expect(tracks[0]).toEqual({
        id: "track-1",
        uri: "spotify:track:track-1",
        title: "Yellow",
        artist: "Coldplay",
        album: "Parachutes",
        durationMs: 269000,
        imageUrl: "https://img.com/1",
        channelOrOwner: "Coldplay",
        externalUrl: "https://open.spotify.com/track/track-1",
        isrc: "GBAYE0000001",
      });
      expect(tracks[1].title).toBe("Fix You");
    });
  });

  describe("searchTrack (generic)", () => {
    it("should search track using TrackSearchQuery and return best match", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          tracks: {
            items: [
              {
                id: "sp-match-1",
                uri: "spotify:track:sp-match-1",
                name: "Numb",
                artists: [{ name: "Linkin Park" }],
                album: { name: "Meteora" },
                duration_ms: 187000,
              },
            ],
          },
        }),
      });

      const match = await client.searchTrack(
        { title: "Numb", artist: "Linkin Park" },
        "test-token"
      );

      expect(match).not.toBeNull();
      expect(match?.trackId).toBe("sp-match-1");
      expect(match?.title).toBe("Numb");
      expect(match?.matchScore).toBeGreaterThanOrEqual(0.6);
    });
  });

  describe("createPlaylist", () => {
    it("should create playlist using CreatePlaylistParams", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "new-playlist-id" }),
      });

      const id = await client.createPlaylist(
        { name: "My New Playlist", description: "Created by Harmonia", isPublic: false },
        "test-token"
      );

      expect(id).toBe("new-playlist-id");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://api.spotify.com/v1/me/playlists",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            name: "My New Playlist",
            description: "Created by Harmonia",
            public: false,
          }),
        })
      );
    });
  });

  describe("addTracksToPlaylist", () => {
    it("should batch tracks by 100 and add them", async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      const uris = Array.from({ length: 150 }, (_, i) => `spotify:track:${i}`);
      await client.addTracksToPlaylist("target-pl-id", uris, "test-token");

      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });
});
