import { performance } from "perf_hooks";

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

export interface MetricsService {
  summary(): Record<string, unknown>;
  recentIngest(): IngestEvent[];
  activePlayback(): PlaybackEvent[];
  topQueues(): Array<{ guildId: string; length: number }>;
  observeIngest(event: IngestEvent): void;
  observePlayback(event: PlaybackEvent): void;
  setQueueDepth(guildId: string, length: number): void;
  setRedisAvailable(value: boolean | null): void;
  incrementConnection(trackId: string): void;
  decrementConnection(trackId: string): void;
  getActiveConnections(): number;
  getConnectionsByTrack(trackId: string): number;
}

interface QueueDepth {
  guildId: string;
  length: number;
}

class MetricsServiceImpl implements MetricsService {
  private readonly windowMs: number;
  private readonly ingestEvents: IngestEvent[] = [];
  private readonly playbackEvents: PlaybackEvent[] = [];
  private readonly queueDepths: Map<string, QueueDepth> = new Map();
  private readonly startedAt = performance.now();
  private redisAvailable: boolean | null = null;
  private readonly activeConnections: Map<string, number> = new Map(); // trackId -> connection count

  constructor(windowSec: number) {
    this.windowMs = windowSec * 1000;
  }

        getConnections(): Array<{ trackId: string; count: number; title?: string; url?: string }> {
        // Return simplified connection info
        // Note: Full connection tracking with titles would need queue service integration
        const result: Array<{ trackId: string; count: number }> = [];
        for (const [trackId, count] of this.activeConnections.entries()) {
          if (count > 0) {
            result.push({ trackId, count });
          }
        }
        return result;
      }

      summary(): Record<string, unknown> {
    const uptimeSec = Math.round((performance.now() - this.startedAt) / 1000);
    const ingestWindow = this.recentIngest();
    const failures = ingestWindow.filter(
      (event) => event.status === "failed",
    ).length;

    const queueSnapshot = Array.from(this.queueDepths.values()).sort(
      (a, b) => b.length - a.length,
    );

    return {
      uptime_sec: uptimeSec,
      version: "0.1.0",
      ingest_queue_len: ingestWindow.length,
      errors_last_5m: failures,
      cache_bytes: 0,
      cache_files: 0,
      cache_hit_ratio: 0,
      active_streams: this.getActiveConnections(),
      redis_ok: this.redisAvailable,
      ffmpeg_ok: true,
      queue_depth_top: queueSnapshot.slice(0, 5),
    };
  }

  recentIngest(): IngestEvent[] {
    const cutoff = Date.now() - this.windowMs;
    return this.ingestEvents.filter((event) => event.createdAt >= cutoff);
  }

  activePlayback(): PlaybackEvent[] {
    return this.playbackEvents.filter((event) => event.status === "playing");
  }

  topQueues(): Array<{ guildId: string; length: number }> {
    return Array.from(this.queueDepths.values())
      .sort((a, b) => b.length - a.length)
      .slice(0, 10);
  }

  observeIngest(event: IngestEvent): void {
    if (!event.createdAt) {
      event.createdAt = Date.now();
    }
    this.ingestEvents.push(event);
    this.trim(this.ingestEvents);
  }

  observePlayback(event: PlaybackEvent): void {
    if (!event.createdAt) {
      event.createdAt = Date.now();
    }
    this.playbackEvents.push(event);
    this.trim(this.playbackEvents);
  }

  setQueueDepth(guildId: string, length: number): void {
    this.queueDepths.set(guildId, { guildId, length });
  }

  setRedisAvailable(value: boolean | null): void {
    this.redisAvailable = value;
  }

  incrementConnection(trackId: string): void {
    const current = this.activeConnections.get(trackId) ?? 0;
    this.activeConnections.set(trackId, current + 1);
  }

  decrementConnection(trackId: string): void {
    const current = this.activeConnections.get(trackId) ?? 0;
    if (current <= 1) {
      this.activeConnections.delete(trackId);
    } else {
      this.activeConnections.set(trackId, current - 1);
    }
  }

  getActiveConnections(): number {
    let total = 0;
    for (const count of this.activeConnections.values()) {
      total += count;
    }
    return total;
  }

  getConnectionsByTrack(trackId: string): number {
    return this.activeConnections.get(trackId) ?? 0;
  }

  private trim<T extends { createdAt?: number }>(events: T[]): void {
    const cutoff = Date.now() - this.windowMs;
    while (events.length > 0) {
      const peek = events[0] as T & { createdAt?: number };
      if (!peek.createdAt || peek.createdAt >= cutoff) {
        break;
      }
      events.shift();
    }
  }
}

export const createMetricsService = (windowSec: number): MetricsService => {
  return new MetricsServiceImpl(windowSec);
};
