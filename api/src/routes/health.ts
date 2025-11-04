import type { ElysiaInstance } from "../types";

export const registerHealthRoutes = (app: ElysiaInstance): void => {
  app.get("/healthz", async ({ services }) => {
    const startedAt = Date.now();

    let redisOk: boolean | null = null;
    if (services.redis) {
      redisOk = await services.redis
        .ping()
        .then((reply) => reply === "PONG")
        .catch(() => false);
    }

    return {
      ok: redisOk !== false,
      redis_ok: redisOk,
      uptime_sec: Math.floor(process.uptime()),
      latency_ms: Date.now() - startedAt,
    };
  });
};
