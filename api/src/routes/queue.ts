import { t } from 'elysia';
import { assertAuthorized, getHeader } from './utils';
import type { ElysiaInstance } from '../types';

const isValidUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
};

export const registerQueueRoutes = (app: ElysiaInstance): void => {
  app.post('/v1/queue/add', async ({ body, headers, services, set, request }) => {
    const startTime = Date.now();
    const apiKey = getHeader(headers, 'x-api-key') || 'unknown';
    const clientIp = getHeader(request.headers, 'x-forwarded-for') || getHeader(request.headers, 'x-real-ip') || 'unknown';
    
    console.log(`[queue] 📥 POST /v1/queue/add`);
    console.log(`[queue]   └─ API Key: ${apiKey.substring(0, 12)}...`);
    console.log(`[queue]   └─ Client IP: ${clientIp}`);
    console.log(`[queue]   └─ Time: ${new Date().toISOString()}`);
    
    try {
      assertAuthorized(headers, services.apiKeyManager);
      console.log(`[queue]   └─ ✅ Authorization: PASSED`);
    } catch (error) {
      console.log(`[queue]   └─ ❌ Authorization: FAILED | ${error instanceof Error ? error.message : 'Unknown'}`);
      throw error;
    }

    const payload = body as {
      guild_id?: string;
      url?: string;
      requested_by?: string;
    };

    console.log(`[queue]   └─ 📋 Payload: Guild=${payload.guild_id} | URL=${payload.url?.substring(0, 60)}... | Requested by=${payload.requested_by || 'unknown'}`);

    if (!payload?.guild_id || typeof payload.guild_id !== 'string' || payload.guild_id.trim().length === 0) {
      set.status = 400;
      console.log(`[queue]   └─ ❌ Validation: FAILED | Missing/invalid guild_id`);
      return {
        ok: false,
        error: 'guild_id is required and must be a non-empty string'
      };
    }

    if (!payload?.url || typeof payload.url !== 'string' || payload.url.trim().length === 0) {
      set.status = 400;
      console.log(`[queue]   └─ ❌ Validation: FAILED | Missing/invalid url`);
      return {
        ok: false,
        error: 'url is required and must be a non-empty string'
      };
    }

    if (!isValidUrl(payload.url)) {
      set.status = 400;
      console.log(`[queue]   └─ ❌ Validation: FAILED | Invalid URL format`);
      return {
        ok: false,
        error: 'url must be a valid HTTP or HTTPS URL'
      };
    }

    if (payload.url.length > 2048) {
      set.status = 400;
      console.log(`[queue]   └─ ❌ Validation: FAILED | URL too long (${payload.url.length} chars)`);
      return {
        ok: false,
        error: 'url exceeds maximum length of 2048 characters'
      };
    }

    console.log(`[queue]   └─ ✅ Validation: PASSED`);

    // Check if track already exists (cache check)
    const existing = await services.queue.lookupByUrl(payload.url.trim());
    if (existing.ready && existing.filePath) {
      const duration = Date.now() - startTime;
      console.log(`[queue]   └─ 📦 Cache: HIT`);
      console.log(`[queue]   └─ 🎵 Track ID: ${existing.trackId.substring(0, 16)}...`);
      console.log(`[queue]   └─ 📝 Title: ${existing.title || 'Unknown'}`);
      console.log(`[queue]   └─ ⏱️  Duration: ${duration}ms`);
      console.log(`[queue] ✅ Request completed successfully`);
      console.log(`[queue] `);
      
      return {
        ok: true,
        track_id: existing.trackId,
        status: "ready",
        title: existing.title,
        url: payload.url.trim(),
        cached: true,
        file_path: existing.filePath,
        requested_by: payload.requested_by?.trim(),
        guild_id: payload.guild_id.trim()
      };
    }

    console.log(`[queue]   └─ 📦 Cache: MISS`);
    console.log(`[queue]   └─ 🎵 Enqueueing new track...`);
    const result = await services.queue.enqueue({
      guild_id: payload.guild_id.trim(),
      url: payload.url.trim(),
      requested_by: payload.requested_by?.trim()
    });

    const duration = Date.now() - startTime;
    console.log(`[queue]   └─ 🆔 Track ID: ${result.trackId.substring(0, 16)}...`);
    console.log(`[queue]   └─ 📊 Status: ${result.status}`);
    console.log(`[queue]   └─ ⏱️  Duration: ${duration}ms`);
    console.log(`[queue] ✅ Track enqueued successfully`);
    console.log(`[queue] `);

    // Get track info if available
    const trackInfo = await services.queue.lookupByUrl(payload.url.trim());

    return {
      ok: true,
      track_id: result.trackId,
      status: result.status,
      title: trackInfo.title,
      url: payload.url.trim(),
      requested_by: payload.requested_by?.trim(),
      guild_id: payload.guild_id.trim()
    };
  }, {
    body: t.Object({
      guild_id: t.String({ minLength: 1, maxLength: 255 }),
      url: t.String({ minLength: 1, maxLength: 2048 }),
      requested_by: t.Optional(t.String({ maxLength: 255 }))
    })
  });
};
