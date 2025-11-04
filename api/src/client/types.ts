/**
 * Client SDK Types for Audio Hub API
 */

export interface AudioHubClientConfig {
  baseUrl: string;
  apiKey?: string;
  timeout?: number;
}

export interface QueueAddRequest {
  guild_id: string;
  url: string;
  requested_by?: string;
}

export interface QueueAddResponse {
  ok: boolean;
  track_id?: string;
  status?: string;
  error?: string;
}

export interface TrackStatusResponse {
  ready: boolean;
  track_id?: string;
  status?: string;
  stream?: {
    url: string;
    expires_at: string;
  };
  error?: string;
}

export interface HealthResponse {
  ok: boolean;
  redis_ok: boolean | null;
  uptime_sec: number;
  latency_ms: number;
}

export interface MetricsSummary {
  uptime_sec: number;
  version: string;
  ingest_queue_len: number;
  errors_last_5m: number;
  cache_bytes: number;
  cache_files: number;
  cache_hit_ratio: number;
  active_streams: number;
  redis_ok: boolean | null;
  ffmpeg_ok: boolean;
  queue_depth_top: Array<{
    guildId: string;
    length: number;
  }>;
}

export interface IngestEvent {
  guildId: string;
  trackId: string;
  durationMs: number;
  status: "success" | "failed";
  createdAt: number;
}

export interface PlaybackEvent {
  guildId: string;
  trackId: string;
  startedAt: number;
  status: "playing" | "ended";
  createdAt?: number;
}

export interface QueueDepth {
  guildId: string;
  length: number;
}

export class AudioHubError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number,
    public readonly response?: unknown
  ) {
    super(message);
    this.name = "AudioHubError";
  }
}

export class AudioHubTimeoutError extends AudioHubError {
  constructor(message: string = "Request timeout") {
    super(message);
    this.name = "AudioHubTimeoutError";
  }
}

export class AudioHubNetworkError extends AudioHubError {
  constructor(message: string, originalError?: Error) {
    super(message);
    this.name = "AudioHubNetworkError";
    if (originalError) {
      this.cause = originalError;
    }
  }
}

