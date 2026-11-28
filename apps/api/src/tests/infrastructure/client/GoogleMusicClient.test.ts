import { GoogleMusicClient } from "@/infrastructure/client/GoogleMusicClient";
import { ServiceProvider } from "@harmonia/shared";

describe("GoogleMusicClient", () => {
  let client: GoogleMusicClient;
  const originalFetch = global.fetch;

  beforeEach(() => {
    client = new GoogleMusicClient();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  describe("getPlaylistInfo", () => {
    it("should fetch YouTube playlist info and return normalized info", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: "PL123",
              snippet: {
                title: "Rock Classics",
                channelTitle: "RockChannel",
                description: "Best of rock",
              },
              contentDetails: {
                itemCount: 15,
              },
            },
          ],
        }),
      });

      const info = await client.getPlaylistInfo("PL123", "test-token");

      expect(info).toEqual({
        id: "PL123",
        title: "Rock Classics",
        channelTile: "RockChannel",
        channelOrOwner: "RockChannel",
        description: "Best of rock",
        itemCount: 15,
        url: "https://www.youtube.com/playlist?list=PL123",
      });
    });

    it("should throw error when playlist not found", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ items: [] }),
      });

      await expect(client.getPlaylistInfo("invalid", "test-token")).rejects.toThrow();
    });
  });

  describe("getPlaylistTracks", () => {
    it("should fetch playlist items and map to UnifiedTrack[]", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              snippet: {
                resourceId: { videoId: "v123" },
                title: "Nirvana - Smells Like Teen Spirit (Official Video)",
                channelTitle: "NirvanaVEVO",
                videoOwnerChannelTitle: "Nirvana",
              },
            },
          ],
        }),
      });

      const tracks = await client.getPlaylistTracks("PL123", "test-token");

      expect(tracks).toHaveLength(1);
      expect(tracks[0].id).toBe("v123");
      expect(tracks[0].title).toBe("Smells Like Teen Spirit");
      expect(tracks[0].artist).toBe("Nirvana");
      expect(tracks[0].uri).toBe("https://www.youtube.com/watch?v=v123");
    });
  });

  describe("searchTrack", () => {
    it("should search YouTube for a track and return best match", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: { videoId: "yt-vid-1" },
              snippet: {
                title: "Linkin Park - Numb (Official Music Video)",
                channelTitle: "Linkin Park",
                thumbnails: { default: { url: "https://img.com/thumb.jpg" } },
              },
            },
          ],
        }),
      });

      const match = await client.searchTrack(
        { title: "Numb", artist: "Linkin Park" },
        "test-token"
      );

      expect(match).not.toBeNull();
      expect(match?.trackId).toBe("yt-vid-1");
      expect(match?.matchScore).toBeGreaterThan(0.6);
      expect(match?.uri).toBe("https://www.youtube.com/watch?v=yt-vid-1");
    });

    it("should return null if no good match is found", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          items: [
            {
              id: { videoId: "random-vid" },
              snippet: {
                title: "Completely unrelated video about cats",
                channelTitle: "CatChannel",
              },
            },
          ],
        }),
      });

      const match = await client.searchTrack(
        { title: "Bohemian Rhapsody", artist: "Queen" },
        "test-token"
      );

      expect(match).toBeNull();
    });
  });

  describe("createPlaylist", () => {
    it("should create YouTube playlist via API", async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "new-yt-playlist-id" }),
      });

      const id = await client.createPlaylist(
        { name: "My YouTube Playlist", description: "Created by Harmonia" },
        "test-token"
      );

      expect(id).toBe("new-yt-playlist-id");
      expect(global.fetch).toHaveBeenCalledWith(
        "https://www.googleapis.com/youtube/v3/playlists?part=snippet,status",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
        })
      );
    });
  });

  describe("addTracksToPlaylist", () => {
    it("should add video items to YouTube playlist", async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      await client.addTracksToPlaylist(
        "PL123",
        ["dQw4w9WgXcQ", "https://www.youtube.com/watch?v=9bZkp7q19f0"],
        "test-token"
      );

      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });
});
