/**
 * Audio Hub API Client SDK
 * 
 * @example
 * ```ts
 * import { AudioHubClient } from './client';
 * 
 * const client = new AudioHubClient({
 *   baseUrl: 'http://localhost:3000',
 *   apiKey: 'your-api-key'
 * });
 * 
 * // Add track to queue
 * const result = await client.queueAdd({
 *   guild_id: '123456',
 *   url: 'https://youtube.com/watch?v=...',
 *   requested_by: 'user123'
 * });
 * 
 * // Check track status
 * const status = await client.getTrackStatus('https://youtube.com/watch?v=...');
 * 
 * // Get metrics
 * const metrics = await client.getMetricsSummary();
 * ```
 */

// Re-export types and classes for easy importing
export type {
  AudioHubClientConfig,
  QueueAddRequest,
  QueueAddResponse,
  TrackStatusResponse,
  HealthResponse,
  MetricsSummary,
  IngestEvent,
  PlaybackEvent,
  QueueDepth,
} from './types';

export {
  AudioHubError,
  AudioHubTimeoutError,
  AudioHubNetworkError,
} from './types';

import type {
  AudioHubClientConfig,
  QueueAddRequest,
  QueueAddResponse,
  TrackStatusResponse,
  HealthResponse,
  MetricsSummary,
  IngestEvent,
  PlaybackEvent,
  QueueDepth,
  AudioHubError,
  AudioHubTimeoutError,
  AudioHubNetworkError,
} from './types';

export class AudioHubClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeout: number;

  constructor(config: AudioHubClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.timeout = config.timeout ?? 30000; // 30 seconds default

    if (!this.baseUrl) {
      throw new Error('baseUrl is required');
    }
  }

  /**
   * Make HTTP request with timeout and error handling
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.apiKey) {
      headers['x-api-key'] = this.apiKey;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type');
      const isJson = contentType?.includes('application/json');

      let data: unknown;
      if (isJson) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      if (!response.ok) {
        const error = data as { error?: string };
        throw new AudioHubError(
          error?.error ?? `HTTP ${response.status}`,
          response.status,
          data
        );
      }

      return data as T;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof AudioHubError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new AudioHubTimeoutError(
            `Request timeout after ${this.timeout}ms`
          );
        }
        throw new AudioHubNetworkError(
          `Network error: ${error.message}`,
          error
        );
      }

      throw new AudioHubNetworkError('Unknown network error');
    }
  }

  /**
   * Check API health status
   */
  async healthCheck(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/healthz', {
      method: 'GET',
    });
  }

  /**
   * Add a track to the ingest queue
   */
  async queueAdd(request: QueueAddRequest): Promise<QueueAddResponse> {
    if (!request.guild_id || !request.url) {
      throw new Error('guild_id and url are required');
    }

    return this.request<QueueAddResponse>('/v1/queue/add', {
      method: 'POST',
      body: JSON.stringify({
        guild_id: request.guild_id,
        url: request.url,
        requested_by: request.requested_by,
      }),
    });
  }

  /**
   * Get track status by URL
   */
  async getTrackStatus(url: string): Promise<TrackStatusResponse> {
    if (!url) {
      throw new Error('url is required');
    }

    const encodedUrl = encodeURIComponent(url);
    return this.request<TrackStatusResponse>(
      `/v1/tracks/by-url?url=${encodedUrl}`,
      {
        method: 'GET',
      }
    );
  }

  /**
   * Poll for track status until ready or timeout
   */
  async waitForTrack(
    url: string,
    options: {
      intervalMs?: number;
      timeoutMs?: number;
      maxAttempts?: number;
    } = {}
  ): Promise<TrackStatusResponse> {
    const {
      intervalMs = 1000,
      timeoutMs = 60000,
      maxAttempts = 60,
    } = options;

    const startTime = Date.now();
    let attempts = 0;

    while (attempts < maxAttempts) {
      const elapsed = Date.now() - startTime;
      if (elapsed > timeoutMs) {
        throw new AudioHubTimeoutError(
          `Track not ready after ${timeoutMs}ms`
        );
      }

      const status = await this.getTrackStatus(url);

      if (status.ready) {
        return status;
      }

      if (status.status === 'failed') {
        throw new AudioHubError('Track processing failed', undefined, status);
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      attempts++;
    }

    throw new AudioHubTimeoutError(
      `Track not ready after ${attempts} attempts`
    );
  }

  /**
   * Get metrics summary
   */
  async getMetricsSummary(): Promise<MetricsSummary> {
    return this.request<MetricsSummary>('/v1/metrics/summary', {
      method: 'GET',
    });
  }

  /**
   * Get recent ingest events
   */
  async getRecentIngestEvents(): Promise<IngestEvent[]> {
    return this.request<IngestEvent[]>('/v1/metrics/ingest/recent', {
      method: 'GET',
    });
  }

  /**
   * Get active playback events
   */
  async getActivePlayback(): Promise<PlaybackEvent[]> {
    return this.request<PlaybackEvent[]>('/v1/metrics/playback/active', {
      method: 'GET',
    });
  }

  /**
   * Get top queues by depth
   */
  async getTopQueues(): Promise<QueueDepth[]> {
    return this.request<QueueDepth[]>('/v1/metrics/queues/top', {
      method: 'GET',
    });
  }

  /**
   * Get stream URL from track status (helper method)
   */
  getStreamUrl(trackStatus: TrackStatusResponse): string | null {
    return trackStatus.stream?.url ?? null;
  }
}
