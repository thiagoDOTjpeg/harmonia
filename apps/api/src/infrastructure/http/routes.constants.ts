/**
 * Constantes centralizadas de rotas da API
 * 
 * Fonte única da verdade para paths de rotas do Express.
 */

// ==================== AUTH ROUTES ====================

export const AUTH_ROUTES = {
  REGISTER: '/auth/register',
  LOGIN: '/auth/login',
  REFRESH: '/auth/refresh',
  LOGOUT: '/auth/logout',
  ME: '/auth/me',
  REQUEST_RESET: '/auth/request-reset',
  RESET_PASSWORD: '/auth/reset-password',
  SET_PASSWORD: '/auth/set-password',
  REQUEST_ACCESS: '/auth/request-access',
  OAUTH_START: '/auth/:provider',
  OAUTH_CALLBACK: '/auth/:provider/callback',
} as const;

// ==================== USER ROUTES ====================

export const USER_ROUTES = {
  DASHBOARD: '/user/dashboard',
  CONNECTIONS: '/user/connections',
  CONNECTION_REVOKE: '/user/connection/:id',
} as const;

// ==================== PLAYLIST ROUTES ====================

export const PLAYLIST_ROUTES = {
  LIST: '/playlists',
  DETAILS: '/playlists/:id',
  DELETE: '/playlists/:id',
  TRACK_CANDIDATES: '/playlists/:id/tracks/:trackId/candidates',
  MATCH_TRACK: '/playlists/:id/tracks/:trackId/match',
} as const;

// ==================== SYNC ROUTES ====================

export const SYNC_ROUTES = {
  SYNC_PLAYLIST: '/sync/playlist',
  RETRY: '/sync/:jobId/retry',
} as const;
