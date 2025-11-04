import { render } from "ejs";
import { readFileSync } from "fs";
import { join } from "path";
import type { ElysiaInstance, AppServices } from "../types";

export const registerMonitorRoutes = (app: ElysiaInstance): void => {
  // Serve monitoring dashboard (no auth required)
  app.get("/monitor", async ({ services }) => {
    const templatePath = join(process.cwd(), "views", "monitor.ejs");
    const template = readFileSync(templatePath, "utf-8");
    
    const metrics = services.metrics.summary();
    const apiKeys = services.apiKeyManager.getAllConfigs();
    
    const html = render(template, {
      metrics,
      apiKeys,
      baseUrl: services.config.basePublicUrl,
    });
    
    return new Response(html, {
      headers: { "Content-Type": "text/html" },
    });
  });

  // API endpoint for realtime metrics (no auth required for monitoring)
  app.get("/api/monitor/stats", async ({ services }) => {
    // Get connections with track info
    const connections = services.metrics.getConnections();
    
    // Enrich with track titles if possible (would need lookupByTrackId method)
    const enrichedConnections = connections.map(conn => ({
      ...conn,
      // Titles will be added via queue service if we have trackId -> title mapping
    }));
    
    const apiKeys = services.apiKeyManager.getAllConfigs().map(key => ({
      name: key.name,
      description: key.description,
      enabled: key.enabled,
      stats: services.apiKeyManager.getUsageStats(key.key),
      createdAt: key.createdAt,
      lastUsed: key.lastUsed,
      // key is intentionally omitted for security
    }));
    
    // Calculate total requests across all API keys
    const totalRequests = apiKeys.reduce((sum, key) => {
      return sum + (key.stats ? key.stats.today : 0);
    }, 0);
    
    // Get system metrics
    const metrics = services.metrics.summary();
    
    // Add system resource info
    const enhancedMetrics = {
      ...metrics,
      cpu_load: getCpuLoad(),
      memory_usage: getMemoryUsage(),
      disk_io: getDiskIO(),
    };
    
    return {
      metrics: enhancedMetrics,
      connections: enrichedConnections,
      apiKeys,
      totalRequests,
      totalConnections: connections.length,
      timestamp: new Date().toISOString(),
    };
  });

  // API endpoint to check API key usage (no auth required)
  app.post("/api/monitor/check-key", async ({ body, services, set }) => {
    try {
      const payload = body as { apiKey?: string };
      
      if (!payload?.apiKey || typeof payload.apiKey !== 'string') {
        set.status = 400;
        return {
          success: false,
          error: 'API key is required'
        };
      }

      const apiKey = payload.apiKey.trim();
      const config = services.apiKeyManager.getConfig(apiKey);
      
      if (!config) {
        return {
          success: false,
          error: 'Invalid API key',
          remaining: 0,
          limit: 0,
          today: 0
        };
      }

      const stats = services.apiKeyManager.getUsageStats(apiKey);
      
      return {
        success: true,
        name: config.name,
        description: config.description,
        enabled: config.enabled,
        remaining: stats.remaining,
        limit: stats.limit,
        today: stats.today,
        lastUsed: config.lastUsed
      };
    } catch (error) {
      set.status = 500;
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  });
};

// Helper functions for system metrics
function getCpuLoad(): string {
  try {
    const usage = process.cpuUsage();
    // CPU usage is in microseconds, convert to percentage approximation
    // This is a simplified calculation - for accurate CPU%, need time-based sampling
    const total = usage.user + usage.system;
    return total > 0 ? `${(total / 1000000).toFixed(2)}%` : '0%';
  } catch {
    return 'N/A';
  }
}

function getMemoryUsage(): string {
  try {
    const usage = process.memoryUsage();
    const usedMB = (usage.heapUsed / 1024 / 1024).toFixed(2);
    const totalMB = (usage.heapTotal / 1024 / 1024).toFixed(2);
    const rssMB = (usage.rss / 1024 / 1024).toFixed(2);
    return `${usedMB} MB / ${totalMB} MB (RSS: ${rssMB} MB)`;
  } catch {
    return 'N/A';
  }
}

function getDiskIO(): string {
  try {
    // Placeholder - actual disk I/O monitoring would require filesystem stats
    // Can be enhanced with fs.statSync or system-specific tools
    return 'Monitoring...';
  } catch {
    return 'N/A';
  }
}
