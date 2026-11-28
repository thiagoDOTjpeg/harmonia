import { z } from "zod";
import { ServiceProvider } from "../enum/service-connection";

export const createSyncPlaylistSchema = z
  .object({
    youtubePlaylistId: z.string().optional(),
    sourcePlaylistId: z.string().optional(),
    sourceProvider: z.nativeEnum(ServiceProvider).default(ServiceProvider.GOOGLE),
    targetProvider: z.nativeEnum(ServiceProvider).default(ServiceProvider.SPOTIFY),
    direction: z.enum(["one_way", "two_way"]).default("one_way"),
    priority: z.number().min(1).max(100).optional(),
  })
  .refine(
    (data) => Boolean(data.youtubePlaylistId || data.sourcePlaylistId),
    {
      message: "Playlist ID é obrigatório (youtubePlaylistId ou sourcePlaylistId)",
      path: ["sourcePlaylistId"],
    }
  );

export const baseSyncPlaylistSchema = z.object({
  jobId: z.string().min(1, "Job ID é obrigatório"),
});

export const matchTrackSchema = z.object({
  spotifyTrackId: z.string().min(1, "Spotify Track ID é obrigatório"),
  spotifyUri: z.string().min(1, "Spotify URI é obrigatório"),
  spotifyArtist: z.string().min(1, "Artista é obrigatório"),
  spotifyAlbum: z.string().default("Unknown"),
  syncNow: z.boolean().optional().default(true),
});

export type getSyncPlaylistStatusDTO = z.infer<typeof baseSyncPlaylistSchema>;
export type cancelSyncPlaylistDTO = z.infer<typeof baseSyncPlaylistSchema>;
export type retrySyncPlaylistDTO = z.infer<typeof baseSyncPlaylistSchema>;
export type createSyncPlaylistDTO = z.infer<typeof createSyncPlaylistSchema>;
export type MatchTrackDTO = z.infer<typeof matchTrackSchema>;
