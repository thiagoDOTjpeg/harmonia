import { MusicMatchingService } from "@/domain/services/MusicMatchingService";
import { ServiceProvider } from "@harmonia/shared";

describe("MusicMatchingService", () => {
  describe("cleanYouTubeTitle", () => {
    it("should remove performance tags and brackets", () => {
      const result = MusicMatchingService.cleanYouTubeTitle(
        "Kendrick Lamar - Not Like Us | From The Block Performance",
      );
      expect(result).toEqual({
        artist: "Kendrick Lamar",
        title: "Not Like Us",
      });

      const colorsResult = MusicMatchingService.cleanYouTubeTitle(
        "Billie Eilish - Birds of a Feather - Colors Show",
      );
      expect(colorsResult.title).toBe("Birds of a Feather");
    });

    it("should remove official video markers, HD, and featured artists", () => {
      const result = MusicMatchingService.cleanYouTubeTitle(
        "Eminem - The Monster (feat. Rihanna) (Official Music Video) [HD]",
      );
      expect(result).toEqual({
        artist: "Eminem",
        title: "The Monster",
      });
    });

    it("should handle artist separator patterns: dash, em dash, and colon", () => {
      const dash = MusicMatchingService.cleanYouTubeTitle("Daft Punk - One More Time");
      expect(dash).toEqual({ artist: "Daft Punk", title: "One More Time" });

      const emDash = MusicMatchingService.cleanYouTubeTitle("Daft Punk – Get Lucky");
      expect(emDash).toEqual({ artist: "Daft Punk", title: "Get Lucky" });

      const colon = MusicMatchingService.cleanYouTubeTitle("Daft Punk: Harder Better Faster");
      expect(colon).toEqual({ artist: "Daft Punk", title: "Harder Better Faster" });
    });

    it("should return title only when no separator is found", () => {
      const result = MusicMatchingService.cleanYouTubeTitle("Bohemian Rhapsody Live 1985");
      expect(result).toEqual({ title: "Bohemian Rhapsody Live 1985" });
    });
  });

  describe("cleanString and normalize", () => {
    it("should clean featured artists and parentheses in cleanString", () => {
      expect(MusicMatchingService.cleanString("Song Title (feat. Drake)")).toBe("Song Title");
    });

    it("should normalize accents, case, and special characters", () => {
      expect(MusicMatchingService.normalize("Água de Beber - Tom Jobim!")).toBe("agua de beber tom jobim");
    });
  });

  describe("similarity", () => {
    it("should return 1.0 for identical strings", () => {
      expect(MusicMatchingService.similarity("Queen", "queen")).toBe(1.0);
    });

    it("should return 0.95 when one string contains another and length ratio > 0.4", () => {
      expect(MusicMatchingService.similarity("Bohemian Rhapsody Remastered", "Bohemian Rhapsody")).toBe(0.95);
    });

    it("should compute Levenshtein distance for differing strings", () => {
      const sim = MusicMatchingService.similarity("kitten", "sitting");
      expect(sim).toBeGreaterThan(0.4);
      expect(sim).toBeLessThan(0.8);
    });
  });

  describe("generateSpotifyQuery", () => {
    it("should generate query for Topic channel", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "Radioactive",
        "Imagine Dragons - Topic",
      );
      expect(query.query).toBe('track:"Radioactive" artist:"Imagine Dragons"');
      expect(query.expectedArtist).toBe("Imagine Dragons");
    });

    it("should generate query for VEVO channel and format camelCase names", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "Blank Space",
        "TaylorSwiftVEVO",
      );
      expect(query.query).toBe('track:"Blank Space" artist:"Taylor Swift"');
      expect(query.expectedArtist).toBe("Taylor Swift");
    });

    it("should detect artist in title when artist matches channel", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "Coldplay - Yellow",
        "Coldplay",
      );
      expect(query.query).toBe('track:"Yellow" artist:"Coldplay"');
      expect(query.expectedTitle).toBe("Yellow");
    });

    it("should handle inverted artist and title", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "In The End - Linkin Park",
        "Linkin Park",
      );
      expect(query.expectedArtist).toBe("Linkin Park");
      expect(query.expectedTitle).toBe("In The End");
    });

    it("should use distributor heuristics when distributor channel is detected", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "Martin Garrix - Animals",
        "Spinnin Records",
      );
      expect(query.expectedArtist).toBe("Martin Garrix");
      expect(query.expectedTitle).toBe("Animals");
    });

    it("should fallback to title only query when channel is distributor and title has no artist", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "Summer Vibes Megamix",
        "Sony Music Entertainment",
      );
      expect(query.query).toBe('track:"Summer Vibes Megamix"');
      expect(query.expectedArtist).toBeNull();
    });

    it("should use channel as artist when not distributor and title has no artist", () => {
      const query = MusicMatchingService.generateSpotifyQuery(
        "My New Song",
        "John Doe",
      );
      expect(query.query).toBe('track:"My New Song" artist:"John Doe"');
      expect(query.expectedArtist).toBe("John Doe");
    });
  });

  describe("calculateMatchScore", () => {
    it("should calculate score when reference artist is present and matches spotify artist", () => {
      const score = MusicMatchingService.calculateMatchScore(
        { title: "Numb", artist: "Linkin Park" },
        { name: "Numb", artists: [{ name: "Linkin Park" }] },
      );
      expect(score).toBeCloseTo(1.0, 1);
    });

    it("should calculate score when reference artist is absent (title only)", () => {
      const score = MusicMatchingService.calculateMatchScore(
        { title: "Numb", artist: null },
        { name: "Numb", artists: [{ name: "Linkin Park" }] },
      );
      expect(score).toBe(1.0);
    });

    it("should penalize score when artist does not match", () => {
      const score = MusicMatchingService.calculateMatchScore(
        { title: "Hello", artist: "Adele" },
        { name: "Hello", artists: [{ name: "Lionel Richie" }] },
      );
      expect(score).toBeLessThan(0.85);
    });
  });

  describe("isLikelyDistributor and extractArtistFromChannel", () => {
    it("should identify distributors correctly", () => {
      expect(MusicMatchingService.isLikelyDistributor("Spinnin Records")).toBe(true);
      expect(MusicMatchingService.isLikelyDistributor("Monstercat")).toBe(true);
      expect(MusicMatchingService.isLikelyDistributor("Queen - Topic")).toBe(false);
      expect(MusicMatchingService.isLikelyDistributor("QueenVEVO")).toBe(false);
    });

    it("should extract artist from Topic and VEVO channels", () => {
      expect(MusicMatchingService.extractArtistFromChannel("Coldplay - Topic")).toBe("Coldplay");
      expect(MusicMatchingService.extractArtistFromChannel("ColdplayVEVO")).toBe("Coldplay");
      expect(MusicMatchingService.extractArtistFromChannel("Random Channel")).toBeNull();
    });
  });

  describe("selectBestVideo", () => {
    it("should prefer Topic or VEVO channel over non-official video", () => {
      const v1 = { videoId: "1", title: "Song", channelTitle: "Artist - Topic" };
      const v2 = { videoId: "2", title: "Song", channelTitle: "Fan Channel" };
      expect(MusicMatchingService.selectBestVideo(v1, v2)).toBe(v1);
      expect(MusicMatchingService.selectBestVideo(v2, v1)).toBe(v1);
    });

    it("should prefer artist channel over distributor channel", () => {
      const v1 = { videoId: "1", title: "Song", channelTitle: "The Beatles" };
      const v2 = { videoId: "2", title: "Song", channelTitle: "Spinnin Records" };
      expect(MusicMatchingService.selectBestVideo(v1, v2)).toBe(v1);
      expect(MusicMatchingService.selectBestVideo(v2, v1)).toBe(v1);
    });

    it("should default to first video when both have same status", () => {
      const v1 = { videoId: "1", title: "Song", channelTitle: "Channel 1" };
      const v2 = { videoId: "2", title: "Song", channelTitle: "Channel 2" };
      expect(MusicMatchingService.selectBestVideo(v1, v2)).toBe(v1);
    });
  });

  describe("generic query builders and track matching", () => {
    it("should generate YouTube query from track title and artist", () => {
      const result = MusicMatchingService.generateYouTubeQuery({
        title: "Numb",
        artist: "Linkin Park",
      });
      expect(result.query).toBe('"Linkin Park" "Numb"');
      expect(result.expectedTitle).toBe("Numb");
      expect(result.expectedArtist).toBe("Linkin Park");
    });

    it("should build search query for Spotify and Google providers", () => {
      const spotifyQuery = MusicMatchingService.buildSearchQuery(
        { title: "Yellow", artist: "Coldplay", channelOrOwner: "Coldplay" },
        ServiceProvider.SPOTIFY
      );
      expect(spotifyQuery.rawQuery).toContain("Yellow");

      const googleQuery = MusicMatchingService.buildSearchQuery(
        { title: "Yellow", artist: "Coldplay" },
        ServiceProvider.GOOGLE
      );
      expect(googleQuery.rawQuery).toBe('"Coldplay" "Yellow"');
    });

    it("should calculate track match score with duration tolerance", () => {
      const scoreCloseDuration = MusicMatchingService.calculateTrackMatchScore(
        { title: "Numb", artist: "Linkin Park", durationMs: 187000 },
        { title: "Numb", artist: "Linkin Park", durationMs: 188000 }
      );
      expect(scoreCloseDuration).toBeCloseTo(1.0, 1);

      const scoreDiffArtist = MusicMatchingService.calculateTrackMatchScore(
        { title: "Numb", artist: "Linkin Park" },
        { title: "Numb", artist: "Different Artist" }
      );
      expect(scoreDiffArtist).toBeLessThan(0.85);
    });
  });
});

