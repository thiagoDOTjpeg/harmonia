import { RecentSync } from "@/domain/entities/RecentSync";
import { User } from "@/domain/entities/User";
import { UserPlaylist } from "@/domain/entities/UserPlaylist";
import { UserSummary } from "@/domain/entities/UserSummary";
import {
  PlaylistTrackBuilder,
  SyncedPlaylistBuilder,
  TrackBuilder,
  UserBuilder,
} from "@/tests/builders";
import { createMockHasher } from "@/tests/factories/MockPasswordHasherFactory";
import { ERRORS } from "@/types/constant/errors";
import { AppError } from "@harmonia/shared";

describe("Domain Entities", () => {
  describe("User Entity", () => {
    it("should create user via factory method with generated id and unverified email", () => {
      const user = User.create({
        name: "John Doe",
        email: "john@example.com",
        passwordHash: "hash-123",
      });

      expect(user.id).toBeDefined();
      expect(user.name).toBe("John Doe");
      expect(user.email).toBe("john@example.com");
      expect(user.isVerified).toBe(false);
      expect(user.hasPassword()).toBe(true);
    });

    it("should convert user to persistence props", () => {
      const user = new UserBuilder().withId("u-1").withName("Jane").withEmail("jane@example.com").build();
      const props = user.toPersistence();

      expect(props.id).toBe("u-1");
      expect(props.name).toBe("Jane");
      expect(props.email).toBe("jane@example.com");
      expect(props.passwordHash).toBe("hashed_password_safe");
    });

    it("should verify email and throw error if already verified", () => {
      const user = new UserBuilder().unverified().build();
      expect(user.isVerified).toBe(false);

      user.verifyEmail();
      expect(user.isVerified).toBe(true);

      expect(() => user.verifyEmail()).toThrow(new AppError(ERRORS.EMAIL_ALREADY_VERIFIED));
    });

    it("should verify password using hasher", async () => {
      const mockHasher = createMockHasher();
      mockHasher.verify.mockResolvedValue(true);

      const user = new UserBuilder().withPasswordHash("hashed-secret").build();
      const isMatch = await user.verifyPassword("plain-secret", mockHasher);

      expect(isMatch).toBe(true);
      expect(mockHasher.verify).toHaveBeenCalledWith("plain-secret", "hashed-secret");

      const userWithoutPassword = new UserBuilder().withoutPassword().build();
      const noMatch = await userWithoutPassword.verifyPassword("plain-secret", mockHasher);
      expect(noMatch).toBe(false);
    });

    it("should change email and reset email verification", () => {
      const user = new UserBuilder().verified().build();
      expect(user.isVerified).toBe(true);

      user.changeEmail("new@example.com");
      expect(user.email).toBe("new@example.com");
      expect(user.isVerified).toBe(false);
    });

    it("should change password", () => {
      const user = new UserBuilder().build();
      user.changePassword("brand-new-hash");
      expect(user.toPersistence().passwordHash).toBe("brand-new-hash");
    });
  });

  describe("Track Entity", () => {
    it("should determine if track has Spotify match", () => {
      const matched = new TrackBuilder().asMatched().build();
      const unmatched = new TrackBuilder().asUnmatched().build();

      expect(matched.hasSpotifyMatch()).toBe(true);
      expect(unmatched.hasSpotifyMatch()).toBe(false);
    });

    it("should evaluate isGoodMatch and needsManualReview based on score", () => {
      const goodTrack = new TrackBuilder().withMatchScore(0.95).build();
      const reviewTrack = new TrackBuilder().withMatchScore(0.45).build();
      const zeroTrack = new TrackBuilder().withMatchScore(0).build();

      expect(goodTrack.isGoodMatch()).toBe(true);
      expect(goodTrack.needsManualReview()).toBe(false);

      expect(reviewTrack.isGoodMatch()).toBe(false);
      expect(reviewTrack.needsManualReview()).toBe(true);

      expect(zeroTrack.isGoodMatch()).toBe(false);
      expect(zeroTrack.needsManualReview()).toBe(false);
    });
  });

  describe("PlaylistTrack Entity", () => {
    it("should evaluate isPending, isSynced, and hasFailed correctly", () => {
      const pending = new PlaylistTrackBuilder().asPending().build();
      const synced = new PlaylistTrackBuilder().asSynced().build();
      const failed = new PlaylistTrackBuilder().asFailed().build();

      expect(pending.isPending()).toBe(true);
      expect(pending.isSynced()).toBe(false);
      expect(pending.hasFailed()).toBe(false);

      expect(synced.isPending()).toBe(false);
      expect(synced.isSynced()).toBe(true);
      expect(synced.hasFailed()).toBe(false);

      expect(failed.isPending()).toBe(false);
      expect(failed.isSynced()).toBe(false);
      expect(failed.hasFailed()).toBe(true);
    });
  });

  describe("SyncedPlaylist Entity", () => {
    it("should check sync status predicates", () => {
      const pending = new SyncedPlaylistBuilder().asPending().build();
      const syncing = new SyncedPlaylistBuilder().asSyncing().build();
      const completed = new SyncedPlaylistBuilder().asCompleted().build();
      const partial = new SyncedPlaylistBuilder().asPartial().build();
      const failed = new SyncedPlaylistBuilder().asFailed().build();

      expect(pending.isPending()).toBe(true);
      expect(syncing.isSyncing()).toBe(true);
      expect(completed.isCompleted()).toBe(true);
      expect(partial.isPartial()).toBe(true);
      expect(failed.hasFailed()).toBe(true);
    });
  });

  describe("UserSummary, UserPlaylist, and RecentSync Entities", () => {
    it("should instantiate entity classes with expected properties", () => {
      const recentSync = new RecentSync("s-1", "Rock", "youtube", "spotify", 25, "2026-01-01", "completed");
      expect(recentSync.id).toBe("s-1");
      expect(recentSync.songs_count).toBe(25);

      const userPlaylist = new UserPlaylist(
        "up-1", "u-1", "yt-1", "Title", "sp-1", "Title", "completed", "2026-01-01", 10, "2026-01-01", "2026-01-01",
      );
      expect(userPlaylist.songs).toBe(10);

      const summary = new UserSummary(
        "u-1", "u@test.com", "User", "2026-01-01", true, true, 5, 4, 100, 95, 20, "2026-01-01", [recentSync],
      );
      expect(summary.total_playlists).toBe(5);
      expect(summary.recent_syncs).toHaveLength(1);
    });
  });
});
