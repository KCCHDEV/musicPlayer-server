import type { Redis } from "ioredis";
import { createApp } from "./app";
import { loadConfig, createApiKeyManager } from "./config";
import { createRedisClient } from "./lib/redis";
import { createSigningService } from "./lib/signing";
import { createMetricsService } from "./services/metrics";
import { createQueueService } from "./services/queue";

const config = loadConfig();
const signing = createSigningService(
  config.signingSecret,
  config.basePublicUrl,
);
const metrics = createMetricsService(config.metricsWindowSec);
const apiKeyManager = createApiKeyManager();

const bootstrap = async () => {
  let redis: Redis | undefined = undefined;

  if (config.redisUrl) {
    try {
      const client = await createRedisClient(config.redisUrl);
      metrics.setRedisAvailable(true);
      redis = client;
    } catch (error) {
      console.warn(
        `[api] redis unavailable (${(error as Error).message}); falling back to in-memory queue`,
      );
      metrics.setRedisAvailable(false);
    }
  } else {
    metrics.setRedisAvailable(null);
  }

  const queue = createQueueService({ redis, metrics, config });

  const app = createApp({
    config,
    redis,
    metrics,
    queue,
    signing,
    apiKeyManager,
  });

  app.listen(config.port, ({ hostname, port }) => {
    console.log(`[api] 🚀 Server started successfully!`);
    console.log(`[api] 📍 Listening on http://${hostname ?? "localhost"}:${port}`);
    console.log(`[api] 🔗 Monitor: http://${hostname ?? "localhost"}:${port}/monitor`);
    console.log(`[api] 📊 Health: http://${hostname ?? "localhost"}:${port}/healthz`);
    console.log(`[api] ⏰ Started at: ${new Date().toISOString()}`);
    console.log(`[api] `);
  });
};

bootstrap().catch((error) => {
  console.error("[api] fatal startup error", error);
  process.exit(1);
});
