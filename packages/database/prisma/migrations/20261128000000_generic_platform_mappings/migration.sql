-- AlterEnum
ALTER TYPE "ServiceProvider" ADD VALUE IF NOT EXISTS 'apple_music';
ALTER TYPE "ServiceProvider" ADD VALUE IF NOT EXISTS 'deezer';
ALTER TYPE "ServiceProvider" ADD VALUE IF NOT EXISTS 'tidal';

-- AlterTable synced_playlists
ALTER TABLE "synced_playlists" ADD COLUMN IF NOT EXISTS "name" TEXT;
ALTER TABLE "synced_playlists" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "synced_playlists" ADD COLUMN IF NOT EXISTS "source_provider" "ServiceProvider" DEFAULT 'google';
ALTER TABLE "synced_playlists" ADD COLUMN IF NOT EXISTS "target_provider" "ServiceProvider" DEFAULT 'spotify';
ALTER TABLE "synced_playlists" ADD COLUMN IF NOT EXISTS "sync_direction" TEXT NOT NULL DEFAULT 'one_way';

-- AlterTable tracks
ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "artist" TEXT;
ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "album" TEXT;
ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "duration_ms" INTEGER;
ALTER TABLE "tracks" ADD COLUMN IF NOT EXISTS "isrc" TEXT;

-- CreateTable playlist_platform_mappings
CREATE TABLE IF NOT EXISTS "playlist_platform_mappings" (
    "id" TEXT NOT NULL,
    "playlist_id" TEXT NOT NULL,
    "provider" "ServiceProvider" NOT NULL,
    "external_id" TEXT NOT NULL,
    "url" TEXT,
    "title" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "playlist_platform_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable track_platform_mappings
CREATE TABLE IF NOT EXISTS "track_platform_mappings" (
    "id" TEXT NOT NULL,
    "track_id" TEXT NOT NULL,
    "provider" "ServiceProvider" NOT NULL,
    "external_id" TEXT NOT NULL,
    "uri" TEXT,
    "title" TEXT,
    "artist" TEXT,
    "album" TEXT,
    "match_score" DOUBLE PRECISION,
    "matched_at" TIMESTAMP(3),
    "raw_metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "track_platform_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "playlist_platform_mappings_provider_external_id_key" ON "playlist_platform_mappings"("provider", "external_id");
CREATE INDEX IF NOT EXISTS "playlist_platform_mappings_playlist_id_idx" ON "playlist_platform_mappings"("playlist_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "track_platform_mappings_provider_external_id_key" ON "track_platform_mappings"("provider", "external_id");
CREATE INDEX IF NOT EXISTS "track_platform_mappings_track_id_idx" ON "track_platform_mappings"("track_id");

-- AddForeignKey
ALTER TABLE "playlist_platform_mappings" ADD CONSTRAINT "playlist_platform_mappings_playlist_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "synced_playlists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "track_platform_mappings" ADD CONSTRAINT "track_platform_mappings_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "tracks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
