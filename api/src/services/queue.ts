import { mkdirSync, createWriteStream, existsSync, unlinkSync } from "fs";
import { join, resolve } from "path";
import type { Redis } from "ioredis";
import type { AppConfig, QueueAddPayload } from "../types";
import type { MetricsService } from "./metrics";
import { trackIdFromUrl } from "../lib/hash";
import YtDlpWrap from "yt-dlp-wrap";
import ffmpeg from "fluent-ffmpeg";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

interface CreateQueueServiceParams {
  redis?: Redis;
  config: AppConfig;
  metrics: MetricsService;
}

export interface EnqueueResult {
  trackId: string;
  status: string;
}

export interface LookupResult {
  ready: boolean;
  trackId: string;
  state: string;
  filePath?: string;
  title?: string;
  url?: string;
}

export interface QueueService {
  enqueue(payload: QueueAddPayload): Promise<EnqueueResult>;
  lookupByUrl(url: string): Promise<LookupResult>;
}

const INGEST_QUEUE_KEY = "ingest:queue";

class RedisQueueService implements QueueService {
  constructor(
    private readonly redis: Redis,
    private readonly metrics: MetricsService,
  ) {}

  async enqueue(payload: QueueAddPayload): Promise<EnqueueResult> {
    const trackId = trackIdFromUrl(payload.url);
    const job = JSON.stringify({
      track_id: trackId,
      url: payload.url,
      guild_id: payload.guild_id,
      requested_by: payload.requested_by ?? null,
      enqueued_at: Date.now(),
    });

    await this.redis.rpush(INGEST_QUEUE_KEY, job);
    await this.redis.set(`track:${trackId}:status`, "queued");
    await this.redis.set(`track:${trackId}:url`, payload.url);
    await this.redis.sadd(`queue:${payload.guild_id}`, trackId);

    const queueLength = await this.redis.llen(INGEST_QUEUE_KEY);
    this.metrics.setQueueDepth("global", queueLength);
    const guildQueueLength = await this.redis.scard(
      `queue:${payload.guild_id}`,
    );
    this.metrics.setQueueDepth(payload.guild_id, guildQueueLength);

    console.log(`[queue] Track added: ${trackId.substring(0, 8)}... | URL: ${payload.url} | Guild: ${payload.guild_id} | Requested by: ${payload.requested_by ?? 'unknown'} | Queue depth: ${queueLength}`);

    return {
      trackId,
      status: "queued",
    };
  }

  async lookupByUrl(url: string): Promise<LookupResult> {
    const trackId = trackIdFromUrl(url);
    const [status, path] = await this.redis.mget(
      `track:${trackId}:status`,
      `track:${trackId}:path`,
    );

    const state = status ?? "missing";

    return {
      ready: state === "ready",
      trackId,
      state,
      filePath: path ?? undefined,
    };
  }
}

interface MemoryTrackState {
  trackId: string;
  state: string;
  guildId: string;
  filePath?: string;
  title?: string;
  url?: string;
  requestedBy?: string;
}

class MemoryQueueService implements QueueService {
  private readonly tracks = new Map<string, MemoryTrackState>();
  private readonly guildQueues = new Map<string, number>();
  private globalQueueDepth = 0;

  constructor(
    private readonly config: AppConfig,
    private readonly metrics: MetricsService,
  ) {
    mkdirSync(this.config.audioDir, { recursive: true });
  }

  async enqueue(payload: QueueAddPayload): Promise<EnqueueResult> {
    const trackId = trackIdFromUrl(payload.url);

    console.log(`[queue] Track added: ${trackId.substring(0, 8)}... | URL: ${payload.url} | Guild: ${payload.guild_id} | Requested by: ${payload.requested_by ?? 'unknown'} | Status: processing`);

    this.tracks.set(trackId, {
      trackId,
      state: "processing",
      guildId: payload.guild_id,
    });

    this.bumpDepth(payload.guild_id, 1);

    void this.processJob({
      trackId,
      guildId: payload.guild_id,
      url: payload.url,
    });

    return {
      trackId,
      status: "processing",
    };
  }

  async lookupByUrl(url: string): Promise<LookupResult> {
    const trackId = trackIdFromUrl(url);
    const track = this.tracks.get(trackId);
    if (!track) {
      return {
        ready: false,
        trackId,
        state: "missing",
      };
    }

          return {
        ready: track.state === "ready",
        trackId: track.trackId,
        state: track.state,
        filePath: track.filePath,
        title: track.title,
        url: track.url,
      };
  }

  private async processJob(job: { trackId: string; guildId: string; url: string }) {
    const tempPath = resolve(join(this.config.audioDir, `${job.trackId}.temp.mp3`));
    // Use MP3 instead of Opus for better browser compatibility and faster streaming
    const outputRelative = `${job.trackId}.mp3`;
    const outputPath = resolve(join(this.config.audioDir, outputRelative));

    try {
      console.log(`[queue] Processing track: ${job.trackId.substring(0, 8)}... | URL: ${job.url}`);

      // Set ffmpeg path
      ffmpeg.setFfmpegPath(ffmpegInstaller.path);

      // Download audio from YouTube using yt-dlp-wrap
      console.log(`[queue] Downloading audio from YouTube...`);
      
      // Create yt-dlp wrapper instance
      // yt-dlp-wrap will automatically download yt-dlp binary on first use
      const ytDlpWrap = new YtDlpWrap();
      
      // Download audio using yt-dlp with proper headers to avoid 403 errors
      // Use temp directory and let yt-dlp handle filename
      const tempDir = resolve(this.config.audioDir);
      const tempOutputTemplate = join(tempDir, `${job.trackId}.temp.%(ext)s`);
      
      // Build yt-dlp arguments with proper headers and options to avoid 403
      const ytDlpArgs = [
        job.url,
        '-f', 'bestaudio/best',
        '-x', '--audio-format', 'mp3',
        '--audio-quality', '0',
        '-o', tempOutputTemplate,
        '--no-playlist',
        '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        '--extractor-args', 'youtube:player_client=android',
        '--referer', 'https://www.youtube.com/',
        '--no-warnings',
        '--quiet',
        '--no-check-certificate',
        '--prefer-insecure',
      ];

      // Try to get video title first
      let videoTitle: string | undefined = undefined;
      try {
        const infoArgs = [
          job.url,
          '--get-title',
          '--no-playlist',
          '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          '--extractor-args', 'youtube:player_client=android',
          '--referer', 'https://www.youtube.com/',
          '--no-warnings',
          '--quiet',
        ];
        const titleOutput = await ytDlpWrap.execPromise(infoArgs);
        // yt-dlp returns string directly for --get-title
        if (typeof titleOutput === 'string' && titleOutput.trim()) {
          videoTitle = titleOutput.trim();
          console.log(`[queue] Video title: ${videoTitle}`);
          
          // Update track with title
          const existingTrack = this.tracks.get(job.trackId);
          if (existingTrack && videoTitle) {
            existingTrack.title = videoTitle;
          }
        } else if (titleOutput && typeof titleOutput === 'object' && 'stdout' in titleOutput) {
          const stdout = (titleOutput as any).stdout;
          if (stdout) {
            videoTitle = stdout.toString().trim();
            console.log(`[queue] Video title: ${videoTitle}`);
            
            const existingTrack = this.tracks.get(job.trackId);
            if (existingTrack && videoTitle) {
              existingTrack.title = videoTitle;
            }
          }
        }
      } catch (titleError) {
        console.warn(`[queue] Failed to get video title:`, titleError);
      }

      try {
        await ytDlpWrap.execPromise(ytDlpArgs);
      } catch (firstError) {
        // If first attempt fails, try with iOS client as fallback
        console.log(`[queue] First download attempt failed, trying with iOS client...`);
        const fallbackArgs = [
          job.url,
          '-f', 'bestaudio/best',
          '-x', '--audio-format', 'mp3',
          '--audio-quality', '0',
          '-o', tempOutputTemplate,
          '--no-playlist',
          '--extractor-args', 'youtube:player_client=ios',
          '--referer', 'https://www.youtube.com/',
          '--no-warnings',
          '--quiet',
        ];
        await ytDlpWrap.execPromise(fallbackArgs);
      }
      
      // Check if temp file exists (yt-dlp may have appended .mp3 extension)
      const tempPathWithExt = tempPath.endsWith('.mp3') ? tempPath : `${tempPath}.mp3`;
      const actualTempPath = existsSync(tempPath) ? tempPath : (existsSync(tempPathWithExt) ? tempPathWithExt : tempPath);
      
      if (!existsSync(actualTempPath)) {
        throw new Error(`Downloaded file not found: ${actualTempPath}`);
      }

      // If temp file is already MP3 and output is MP3, just copy it (skip conversion for faster processing)
      if (actualTempPath.endsWith('.mp3') && outputPath.endsWith('.mp3')) {
        console.log(`[queue] File is already MP3 format, copying directly...`);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const tempFile = (globalThis as any).Bun.file(actualTempPath);
        const arrayBuffer = await tempFile.arrayBuffer();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (globalThis as any).Bun.write(outputPath, arrayBuffer);
        console.log(`[queue] File copied successfully`);
      } else {
        console.log(`[queue] Converting audio to MP3 format...`);
        
        // Convert to MP3 using ffmpeg (optimized for faster streaming)
        await new Promise<void>((resolve, reject) => {
          ffmpeg(actualTempPath)
            .audioCodec('libmp3lame')
            .audioBitrate(128)
            .audioChannels(2)
            .audioFrequency(44100)
            .format('mp3')
            .outputOptions([
              '-movflags', '+faststart', // Optimize for streaming
              '-write_xing', '0', // Faster encoding
            ])
                         .output(outputPath)
            .on('end', () => {
              console.log(`[queue] Conversion completed`);
              resolve();
            })
            .on('error', (err) => {
              console.error(`[queue] FFmpeg error:`, err);
              reject(err);
            })
            .run();
        });
      }

      // Clean up temporary file
      const tempPathForCleanup = tempPath.endsWith('.mp3') ? tempPath : `${tempPath}.mp3`;
      if (existsSync(tempPath)) {
        unlinkSync(tempPath);
      }
      if (existsSync(tempPathForCleanup) && tempPathForCleanup !== tempPath) {
        unlinkSync(tempPathForCleanup);
      }

      // Get file size
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const file = (globalThis as any).Bun.file(outputPath);
      const fileSize = await file.exists() ? file.size : 0;
      const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);

      // Get track title from metadata if available
      const track = this.tracks.get(job.trackId);
      const title = track?.title || videoTitle || `Track ${job.trackId.substring(0, 8)}...`;
      
      console.log(`[queue] ✅ Track ready: ${job.trackId.substring(0, 8)}... | Title: ${title} | File: ${outputRelative} | Size: ${fileSizeMB} MB`);

                // Update track state with title and file info
          const existingTrack = this.tracks.get(job.trackId);
          this.tracks.set(job.trackId, {
            trackId: job.trackId,
            state: "ready",
            guildId: job.guildId,
            filePath: outputRelative,
            url: job.url,
            title: existingTrack?.title || videoTitle || `Track ${job.trackId.substring(0, 8)}...`,
            requestedBy: existingTrack?.requestedBy,
          });
    } catch (error) {
      console.error(`[queue] Track failed: ${job.trackId.substring(0, 8)}... | Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Clean up on error
      const tempPathForErrorCleanup = tempPath.endsWith('.mp3') ? tempPath : `${tempPath}.mp3`;
      if (existsSync(tempPath)) {
        try {
          unlinkSync(tempPath);
        } catch (cleanupError) {
          // Ignore cleanup errors
        }
      }
      if (existsSync(tempPathForErrorCleanup) && tempPathForErrorCleanup !== tempPath) {
        try {
          unlinkSync(tempPathForErrorCleanup);
        } catch (cleanupError) {
          // Ignore cleanup errors
        }
      }
      if (existsSync(outputPath)) {
        try {
          unlinkSync(outputPath);
        } catch (cleanupError) {
          // Ignore cleanup errors
        }
      }

      this.tracks.set(job.trackId, {
        trackId: job.trackId,
        state: "failed",
        guildId: job.guildId,
      });
    } finally {
      this.bumpDepth(job.guildId, -1);
    }
  }

  private bumpDepth(guildId: string, delta: number) {
    this.globalQueueDepth = Math.max(0, this.globalQueueDepth + delta);
    this.metrics.setQueueDepth("global", this.globalQueueDepth);

    const current = this.guildQueues.get(guildId) ?? 0;
    const next = Math.max(0, current + delta);
    this.guildQueues.set(guildId, next);
    this.metrics.setQueueDepth(guildId, next);
  }
}

export const createQueueService = ({
  redis,
  config,
  metrics,
}: CreateQueueServiceParams): QueueService => {
  if (redis) {
    return new RedisQueueService(redis, metrics);
  }

  return new MemoryQueueService(config, metrics);
};
