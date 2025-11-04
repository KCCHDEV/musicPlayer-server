import { assertAuthorized, getHeader } from './utils';
import type { ElysiaInstance } from '../types';
import { randomUUID } from 'crypto';

// In-memory playlist storage (can be moved to Redis later)
const playlists = new Map<string, {
  id: string;
  name: string;
  description?: string;
  tracks: Array<{
    trackId: string;
    url: string;
    title?: string;
    addedAt: string;
    addedBy?: string;
  }>;
  createdAt: string;
  updatedAt: string;
  guildId?: string;
  ownerId?: string;
}>();

export const registerPlaylistRoutes = (app: ElysiaInstance): void => {
  // Create a new playlist
  app.post('/v1/playlists', async ({ body, headers, services, set }) => {
    const apiKey = getHeader(headers, 'x-api-key') || 'unknown';
    console.log(`[playlist] 📝 POST /v1/playlists | API Key: ${apiKey.substring(0, 8)}...`);
    
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const payload = body as {
      name?: string;
      description?: string;
      guild_id?: string;
      owner_id?: string;
    };

    if (!payload?.name || typeof payload.name !== 'string' || payload.name.trim().length === 0) {
      set.status = 400;
      return {
        ok: false,
        error: 'name is required and must be a non-empty string'
      };
    }

    if (payload.name.length > 255) {
      set.status = 400;
      return {
        ok: false,
        error: 'name exceeds maximum length of 255 characters'
      };
    }

    const playlistId = randomUUID();
    const now = new Date().toISOString();

    const playlist = {
      id: playlistId,
      name: payload.name.trim(),
      description: payload.description?.trim(),
      tracks: [],
      createdAt: now,
      updatedAt: now,
      guildId: payload.guild_id?.trim(),
      ownerId: payload.owner_id?.trim(),
    };

    playlists.set(playlistId, playlist);

    console.log(`[playlist] ✅ Playlist created | ID: ${playlistId.substring(0, 8)}... | Name: ${playlist.name}`);

    return {
      ok: true,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        track_count: playlist.tracks.length,
        created_at: playlist.createdAt,
        guild_id: playlist.guildId,
        owner_id: playlist.ownerId,
      }
    };
  });

  // Get playlist by ID
  app.get('/v1/playlists/:id', async ({ params, headers, services, set }) => {
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const { id } = params as { id?: string };
    
    if (!id) {
      set.status = 400;
      return {
        ok: false,
        error: 'playlist id is required'
      };
    }

    const playlist = playlists.get(id);
    
    if (!playlist) {
      set.status = 404;
      return {
        ok: false,
        error: 'playlist not found'
      };
    }

    return {
      ok: true,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        tracks: playlist.tracks,
        track_count: playlist.tracks.length,
        created_at: playlist.createdAt,
        updated_at: playlist.updatedAt,
        guild_id: playlist.guildId,
        owner_id: playlist.ownerId,
      }
    };
  });

  // List all playlists (optionally filter by guild_id)
  app.get('/v1/playlists', async ({ query, headers, services, set }) => {
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const guildId = (query as { guild_id?: string })?.guild_id;

    const allPlaylists = Array.from(playlists.values())
      .filter(p => !guildId || p.guildId === guildId)
      .map(p => ({
        id: p.id,
        name: p.name,
        description: p.description,
        track_count: p.tracks.length,
        created_at: p.createdAt,
        updated_at: p.updatedAt,
        guild_id: p.guildId,
        owner_id: p.ownerId,
      }));

    return {
      ok: true,
      playlists: allPlaylists,
      total: allPlaylists.length
    };
  });

  // Add track to playlist
  app.post('/v1/playlists/:id/tracks', async ({ params, body, headers, services, set }) => {
    const apiKey = getHeader(headers, 'x-api-key') || 'unknown';
    console.log(`[playlist] ➕ POST /v1/playlists/:id/tracks | API Key: ${apiKey.substring(0, 8)}...`);
    
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const { id } = params as { id?: string };
    
    if (!id) {
      set.status = 400;
      return {
        ok: false,
        error: 'playlist id is required'
      };
    }

    const playlist = playlists.get(id);
    
    if (!playlist) {
      set.status = 404;
      return {
        ok: false,
        error: 'playlist not found'
      };
    }

    const payload = body as {
      track_id?: string;
      url?: string;
      title?: string;
      added_by?: string;
    };

    if (!payload?.track_id && !payload?.url) {
      set.status = 400;
      return {
        ok: false,
        error: 'either track_id or url is required'
      };
    }

    // If URL is provided, we need to get or create track
    let trackId = payload.track_id;
    let url = payload.url;

    if (url && !trackId) {
      // Generate track ID from URL (using same logic as queue service)
      const { trackIdFromUrl } = await import('../lib/hash');
      trackId = trackIdFromUrl(url);
      
      // Check if track exists in queue
      const existing = await services.queue.lookupByUrl(url);
      if (existing.trackId) {
        trackId = existing.trackId;
        url = url; // Keep the provided URL
      }
    }

    if (!trackId) {
      set.status = 400;
      return {
        ok: false,
        error: 'could not determine track_id'
      };
    }

    // Check if track already exists in playlist
    const existingTrackIndex = playlist.tracks.findIndex(t => t.trackId === trackId);
    
    if (existingTrackIndex >= 0) {
      set.status = 409;
      return {
        ok: false,
        error: 'track already exists in playlist'
      };
    }

    // Get track info from queue service
    let trackTitle = payload.title;
    if (url && !trackTitle) {
      const trackInfo = await services.queue.lookupByUrl(url);
      trackTitle = trackInfo.title;
    }

    const track = {
      trackId,
      url: url || '',
      title: trackTitle,
      addedAt: new Date().toISOString(),
      addedBy: payload.added_by,
    };

    playlist.tracks.push(track);
    playlist.updatedAt = new Date().toISOString();

    console.log(`[playlist] ✅ Track added | Playlist: ${playlist.name} | Track: ${trackId.substring(0, 8)}... | Title: ${trackTitle || 'Unknown'}`);

    return {
      ok: true,
      track,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        track_count: playlist.tracks.length,
      }
    };
  });

  // Remove track from playlist
  app.delete('/v1/playlists/:id/tracks/:trackId', async ({ params, headers, services, set }) => {
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const { id, trackId } = params as { id?: string; trackId?: string };
    
    if (!id || !trackId) {
      set.status = 400;
      return {
        ok: false,
        error: 'playlist id and track_id are required'
      };
    }

    const playlist = playlists.get(id);
    
    if (!playlist) {
      set.status = 404;
      return {
        ok: false,
        error: 'playlist not found'
      };
    }

    const trackIndex = playlist.tracks.findIndex(t => t.trackId === trackId);
    
    if (trackIndex < 0) {
      set.status = 404;
      return {
        ok: false,
        error: 'track not found in playlist'
      };
    }

    playlist.tracks.splice(trackIndex, 1);
    playlist.updatedAt = new Date().toISOString();

    console.log(`[playlist] 🗑️ Track removed | Playlist: ${playlist.name} | Track: ${trackId.substring(0, 8)}...`);

    return {
      ok: true,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        track_count: playlist.tracks.length,
      }
    };
  });

  // Delete playlist
  app.delete('/v1/playlists/:id', async ({ params, headers, services, set }) => {
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const { id } = params as { id?: string };
    
    if (!id) {
      set.status = 400;
      return {
        ok: false,
        error: 'playlist id is required'
      };
    }

    const playlist = playlists.get(id);
    
    if (!playlist) {
      set.status = 404;
      return {
        ok: false,
        error: 'playlist not found'
      };
    }

    playlists.delete(id);

    console.log(`[playlist] 🗑️ Playlist deleted | ID: ${id.substring(0, 8)}... | Name: ${playlist.name}`);

    return {
      ok: true,
      message: 'playlist deleted'
    };
  });

  // Update playlist metadata
  app.patch('/v1/playlists/:id', async ({ params, body, headers, services, set }) => {
    try {
      assertAuthorized(headers, services.apiKeyManager);
    } catch (error) {
      throw error;
    }

    const { id } = params as { id?: string };
    
    if (!id) {
      set.status = 400;
      return {
        ok: false,
        error: 'playlist id is required'
      };
    }

    const playlist = playlists.get(id);
    
    if (!playlist) {
      set.status = 404;
      return {
        ok: false,
        error: 'playlist not found'
      };
    }

    const payload = body as {
      name?: string;
      description?: string;
    };

    if (payload.name !== undefined) {
      if (typeof payload.name !== 'string' || payload.name.trim().length === 0) {
        set.status = 400;
        return {
          ok: false,
          error: 'name must be a non-empty string'
        };
      }
      playlist.name = payload.name.trim();
    }

    if (payload.description !== undefined) {
      playlist.description = payload.description?.trim();
    }

    playlist.updatedAt = new Date().toISOString();

    console.log(`[playlist] ✏️ Playlist updated | ID: ${id.substring(0, 8)}... | Name: ${playlist.name}`);

    return {
      ok: true,
      playlist: {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        track_count: playlist.tracks.length,
        updated_at: playlist.updatedAt,
      }
    };
  });
};
