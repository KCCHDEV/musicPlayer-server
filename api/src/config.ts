import { resolve, join } from "path";
import type { AppConfig } from "./types";
import { ApiKeyManager } from "./services/api-key-manager";

const parseNumber = (value: string | undefined, fallback: number): number => {
  if (!value) return fallback;
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

export const loadConfig = (): AppConfig => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const env = (globalThis as any).process?.env || (globalThis as any).Bun?.env || {};
  const {
    PORT,
    REDIS_URL,
    SIGNING_SECRET,
    BASE_PUBLIC_URL,
    AUDIO_DIR,
    METRICS_WINDOW_SEC,
    API_KEYS,
  } = env;

  if (!SIGNING_SECRET) {
    throw new Error("SIGNING_SECRET is required for API service");
  }

  if (!BASE_PUBLIC_URL) {
    throw new Error("BASE_PUBLIC_URL is required for API service");
  }

  const apiKeys = new Set<string>(
    (API_KEYS ?? "")
      .split(",")
      .map((key: string) => key.trim())
      .filter(Boolean),
  );

  const audioDir = resolve(process.cwd(), AUDIO_DIR ?? "../data/audio");
  const redisUrl = REDIS_URL?.trim() || undefined;

  const port = parseNumber(PORT, 8744); // Default to 8744 instead of 3000
  const baseUrl = BASE_PUBLIC_URL?.replace(/\/$/, "") || `http://localhost:${port}`;
  
  console.log(`[config] 🔧 Configuration loaded:`);
  console.log(`[config]   PORT: ${port}`);
  console.log(`[config]   BASE_PUBLIC_URL: ${baseUrl}`);
  console.log(`[config]   AUDIO_DIR: ${audioDir}`);
  console.log(`[config]   REDIS_URL: ${redisUrl || 'not configured (using in-memory)'}`);
  
  return {
    port,
    redisUrl,
    signingSecret: SIGNING_SECRET,
    basePublicUrl: baseUrl,
    audioDir,
    metricsWindowSec: parseNumber(METRICS_WINDOW_SEC, 300),
    apiKeys,
  };
};

export const createApiKeyManager = (): ApiKeyManager => {
  const configDir = resolve(process.cwd(), "config");
  return new ApiKeyManager(configDir);
};
