import { Elysia } from "elysia";
import type { AppServices, ElysiaInstance } from "./types";
import { getHeader } from "./routes/utils";
import { registerHealthRoutes } from "./routes/health";
import { registerQueueRoutes } from "./routes/queue";
import { registerTrackRoutes } from "./routes/tracks";
import { registerMetricsRoutes } from "./routes/metrics";
import { registerStreamRoutes } from "./routes/stream";
import { registerMonitorRoutes } from "./routes/monitor";
import { registerPlaylistRoutes } from "./routes/playlist";

export const createApp = (services: AppServices): ElysiaInstance => {
  const app = new Elysia({ name: "audio-hub-api" });

  app.decorate("services", services);

  // Log all incoming requests
  app.onRequest(({ request, set }) => {
    const method = request.method;
    const url = new URL(request.url);
    const path = url.pathname;
    const timestamp = new Date().toISOString();
    
    // Don't log health checks too frequently
    if (!path.includes('/healthz') && !path.includes('/api/monitor/stats')) {
      console.log(`[api] 🌐 ${method} ${path} | Time: ${timestamp}`);
    }
  });

  // Add CORS middleware - allow all origins for music streaming
  app.onRequest(({ set, request }) => {
    const origin = getHeader(request.headers, "origin");
    
    // Set CORS headers
    set.headers["Access-Control-Allow-Origin"] = origin || "*";
    set.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS";
    set.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, x-api-key";
    set.headers["Access-Control-Allow-Credentials"] = "true";
    set.headers["Access-Control-Max-Age"] = "86400"; // 24 hours
  });

  // Handle preflight requests
  app.options("*", ({ set }) => {
    set.status = 204;
    return "";
  });

  app.onError(({ error, set }) => {
    // Preserve CORS headers on errors
    const errorMessage = error instanceof Error ? error.message : String(error ?? "");
    
    if (errorMessage.includes("Unauthorized") || errorMessage.includes("unauthorized")) {
      set.status = 401;
      return { ok: false, error: "unauthorized", message: errorMessage };
    }

    set.status = 500;
    return { ok: false, error: errorMessage || "internal_error" };
  });

  registerHealthRoutes(app);
  registerQueueRoutes(app);
  registerTrackRoutes(app);
  registerMetricsRoutes(app);
  registerStreamRoutes(app);
  registerMonitorRoutes(app);
  registerPlaylistRoutes(app);

  return app;
};
