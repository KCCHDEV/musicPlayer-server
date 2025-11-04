import { assertAuthorized } from './utils';
import type { ElysiaInstance, TrackUrlResponse } from '../types';

const isValidUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
};

export const registerTrackRoutes = (app: ElysiaInstance): void => {
  app.get('/v1/tracks/by-url', async ({ headers, query, services, set }) => {
    assertAuthorized(headers, services.apiKeyManager);

    const targetUrl = query?.url;
    if (!targetUrl || typeof targetUrl !== 'string' || targetUrl.trim().length === 0) {
      set.status = 400;
      return {
        ready: false,
        error: 'url query parameter is required and must be a non-empty string'
      };
    }

    if (!isValidUrl(targetUrl)) {
      set.status = 400;
      return {
        ready: false,
        error: 'url must be a valid HTTP or HTTPS URL'
      };
    }

    if (targetUrl.length > 2048) {
      set.status = 400;
      return {
        ready: false,
        error: 'url exceeds maximum length of 2048 characters'
      };
    }

    const status = await services.queue.lookupByUrl(targetUrl.trim());
    const response: TrackUrlResponse = {
      ready: status.ready,
      track_id: status.trackId,
      status: status.state,
      title: status.title,
    };

    if (status.ready && status.filePath) {
      const token = services.signing.issue({
        trackId: status.trackId,
        filePath: status.filePath
      });
      response.stream = {
        url: token.url,
        expires_at: token.expiresAt.toISOString()
      };
    }

    return response;
  });
};
