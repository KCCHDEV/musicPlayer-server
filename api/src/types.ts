import type { Redis } from "ioredis";
import type { Elysia } from "elysia";
import type { QueueService } from "./services/queue";
import type { MetricsService } from "./services/metrics";
import type { SigningService } from "./lib/signing";
import type { ApiKeyManager } from "./services/api-key-manager";

export interface AppConfig {
  port: number;
  redisUrl?: string;
  signingSecret: string;
  basePublicUrl: string;
  audioDir: string;
  metricsWindowSec: number;
  apiKeys: Set<string>; // Legacy support, deprecated
}

export interface AppServices {
  config: AppConfig;
  redis?: Redis;
  queue: QueueService;
  metrics: MetricsService;
  signing: SigningService;
  apiKeyManager: ApiKeyManager;
}

// Extended metrics service interface
declare module './services/metrics' {
  interface MetricsService {
    getConnections(): Array<{ trackId: string; count: number; title?: string; url?: string }>;
  }
}

export type ElysiaInstance = Elysia<any>;

export interface QueueAddPayload {
  guild_id: string;
  url: string;
  requested_by?: string;
}

export interface TrackUrlResponse {
  ready: boolean;
  stream?: {
    url: string;
    expires_at: string;
  };
  track_id?: string;
  status?: string;
  title?: string;
}
