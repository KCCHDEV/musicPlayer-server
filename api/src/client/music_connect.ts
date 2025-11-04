/**
 * Audio Hub Music Connect - Standalone Client SDK
 * 
 * Standalone module สำหรับเชื่อมต่อ Audio Hub API
 * สามารถ copy ไปใช้ใน project อื่นได้เลย
 * 
 * @example
 * ```ts
 * import { MusicConnect } from './music_connect';
 * 
 * const client = new MusicConnect({
 *   apiUrl: 'http://localhost:3000',
 *   apiKey: 'your-api-key'
 * });
 * 
 * // เพิ่มเพลงเข้าคิว
 * const result = await client.addTrack({
 *   guildId: '123456',
 *   url: 'https://youtube.com/watch?v=...',
 *   requestedBy: 'user123'
 * });
 * 
 * // ตรวจสอบสถานะ
 * const status = await client.getTrackStatus('https://youtube.com/watch?v=...');
 * 
 * // รอให้เพลงพร้อม
 * const ready = await client.waitForTrack(url);
 * ```
 */

// ============================================================================
// Types
// ============================================================================

export interface MusicConnectConfig {
  apiUrl: string;
  apiKey?: string;
  timeout?: number;
}

export interface AddTrackRequest {
  guildId: string;
  url: string;
  requestedBy?: string;
}

export interface AddTrackResponse {
  ok: boolean;
  trackId?: string;
  status?: string;
  error?: string;
}

export interface TrackStatus {
  ready: boolean;
  trackId?: string;
  status?: string;
  streamUrl?: string;
  expiresAt?: string;
  error?: string;
}

export interface HealthStatus {
  ok: boolean;
  redisOk: boolean | null;
  uptimeSec: number;
  latencyMs: number;
}

export interface Metrics {
  uptimeSec: number;
  version: string;
  activeStreams: number;
  errorsLast5m: number;
  cacheFiles: number;
  cacheBytes: number;
}

// ============================================================================
// Error Classes
// ============================================================================

export class MusicConnectError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly response?: unknown
  ) {
    super(message);
    this.name = 'MusicConnectError';
  }
}

export class MusicConnectTimeoutError extends MusicConnectError {
  constructor(message: string = 'Request timeout') {
    super(message);
    this.name = 'MusicConnectTimeoutError';
  }
}

export class MusicConnectNetworkError extends MusicConnectError {
  constructor(message: string, public readonly originalError?: Error) {
    super(message);
    this.name = 'MusicConnectNetworkError';
  }
}

// ============================================================================
// Client Class
// ============================================================================

export class MusicConnect {
  private readonly apiUrl: string;
  private readonly apiKey?: string;
  private readonly timeout: number;

  constructor(config: MusicConnectConfig) {
    this.apiUrl = config.apiUrl.replace(/\/$/, '');
    this.apiKey = config.apiKey;
    this.timeout = config.timeout ?? 30000;

    if (!this.apiUrl) {
      throw new Error('apiUrl is required');
    }
  }

  /**
   * Internal HTTP request method
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.apiUrl}${endpoint}`;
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
        throw new MusicConnectError(
          error?.error ?? `HTTP ${response.status}`,
          response.status,
          data
        );
      }

      return data as T;
    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof MusicConnectError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new MusicConnectTimeoutError(
            `Request timeout after ${this.timeout}ms`
          );
        }
        throw new MusicConnectNetworkError(
          `Network error: ${error.message}`,
          error
        );
      }

      throw new MusicConnectNetworkError('Unknown network error');
    }
  }

  /**
   * ตรวจสอบสถานะ API
   */
  async checkHealth(): Promise<HealthStatus> {
    return this.request<HealthStatus>('/healthz', {
      method: 'GET',
    });
  }

  /**
   * เพิ่มเพลงเข้าคิว
   */
  async addTrack(request: AddTrackRequest): Promise<AddTrackResponse> {
    if (!request.guildId || !request.url) {
      throw new Error('guildId and url are required');
    }

    const response = await this.request<AddTrackResponse>('/v1/queue/add', {
      method: 'POST',
      body: JSON.stringify({
        guild_id: request.guildId,
        url: request.url,
        requested_by: request.requestedBy,
      }),
    });

    return response;
  }

  /**
   * ตรวจสอบสถานะเพลง
   */
  async getTrackStatus(url: string): Promise<TrackStatus> {
    if (!url) {
      throw new Error('url is required');
    }

    const encodedUrl = encodeURIComponent(url);
    const response = await this.request<{
      ready: boolean;
      track_id?: string;
      status?: string;
      stream?: {
        url: string;
        expires_at: string;
      };
      error?: string;
    }>(`/v1/tracks/by-url?url=${encodedUrl}`, {
      method: 'GET',
    });

    return {
      ready: response.ready,
      trackId: response.track_id,
      status: response.status,
      streamUrl: response.stream?.url,
      expiresAt: response.stream?.expires_at,
      error: response.error,
    };
  }

  /**
   * รอให้เพลงพร้อมเล่น (polling)
   */
  async waitForTrack(
    url: string,
    options: {
      intervalMs?: number;
      timeoutMs?: number;
      maxAttempts?: number;
    } = {}
  ): Promise<TrackStatus> {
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
        throw new MusicConnectTimeoutError(
          `Track not ready after ${timeoutMs}ms`
        );
      }

      const status = await this.getTrackStatus(url);

      if (status.ready) {
        return status;
      }

      if (status.status === 'failed') {
        throw new MusicConnectError('Track processing failed', undefined, status);
      }

      await new Promise((resolve) => setTimeout(resolve, intervalMs));
      attempts++;
    }

    throw new MusicConnectTimeoutError(
      `Track not ready after ${attempts} attempts`
    );
  }

  /**
   * ดึงข้อมูล metrics
   */
  async getMetrics(): Promise<Metrics> {
    const response = await this.request<{
      uptime_sec: number;
      version: string;
      active_streams: number;
      errors_last_5m: number;
      cache_files: number;
      cache_bytes: number;
    }>('/v1/metrics/summary', {
      method: 'GET',
    });

    return {
      uptimeSec: response.uptime_sec,
      version: response.version,
      activeStreams: response.active_streams,
      errorsLast5m: response.errors_last_5m,
      cacheFiles: response.cache_files,
      cacheBytes: response.cache_bytes,
    };
  }
}

// Default export
export default MusicConnect;

