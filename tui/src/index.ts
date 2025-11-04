import blessed from "neo-blessed";
import { createApiClient } from "./services/api";

const apiBase = Bun.env.API_BASE_URL ?? "http://localhost:3000";
const apiKey = Bun.env.API_KEY ?? Bun.env.API_KEYS?.split(",")[0] ?? "";
const refreshIntervalMs = 2000;

const screen = blessed.screen({
  smartCSR: true,
  title: "Audio Hub Monitor",
});

const header = blessed.box({
  top: 0,
  left: 0,
  width: "50%",
  height: 3,
  tags: true,
  content: "{bold}Audio Hub Overview{/bold}",
  border: "line",
  style: {
    border: {
      fg: "cyan",
    },
  },
});

const statusBox = blessed.box({
  top: 3,
  left: 0,
  width: "50%",
  height: 10,
  label: " Status ",
  tags: true,
  border: "line",
});

const metricsBox = blessed.box({
  top: 0,
  left: "50%",
  width: "50%",
  height: "50%",
  label: " Metrics ",
  tags: true,
  border: "line",
});

const logBox = blessed.box({
  top: "50%",
  left: 0,
  width: "100%",
  height: "50%",
  label: " Logs (Pub/Sub) ",
  tags: true,
  border: "line",
  scrollable: true,
  alwaysScroll: true,
  keys: true,
  scrollbar: {
    ch: " ",
    inverse: true,
  },
});

screen.append(header);
screen.append(statusBox);
screen.append(metricsBox);
screen.append(logBox);

const api = createApiClient({ baseUrl: apiBase, apiKey });

const logMessages: string[] = [];

const renderSummary = (summary: Record<string, unknown>) => {
  const lines = Object.entries(summary)
    .slice(0, 10)
    .map(([key, value]) => `${key}: ${value}`);
  metricsBox.setContent(lines.join("\n"));
};

const renderStatus = (summary: Record<string, unknown>, ok: boolean) => {
  const redisState = summary.redis_ok as boolean | null | undefined;
  let redisLabel = "[ ] Redis (disabled)";
  if (redisState === true) {
    redisLabel = "[✓] Redis";
  } else if (redisState === false) {
    redisLabel = "[x] Redis";
  }

  const ffmpegState = summary.ffmpeg_ok as boolean | undefined;
  const ffmpegLabel =
    ffmpegState === undefined
      ? "[?] FFmpeg"
      : ffmpegState
        ? "[✓] FFmpeg"
        : "[x] FFmpeg";

  const apiStatus = ok ? "[✓] API" : "[x] API";

  statusBox.setContent(
    `{bold}Services{/bold}\n${apiStatus}\n${redisLabel}\n${ffmpegLabel}\n\n` +
      `Uptime: ${summary.uptime_sec ?? "?"}s\nActive Streams: ${summary.active_streams ?? 0}`,
  );
};

const pushLog = (message: string) => {
  logMessages.push(message);
  if (logMessages.length > 100) {
    logMessages.shift();
  }
  logBox.setContent(logMessages.join("\n"));
};

const refresh = async () => {
  try {
    const summary = await api.summary();
    renderSummary(summary);
    renderStatus(summary, true);
    pushLog(`[${new Date().toISOString()}] metrics refreshed`);
  } catch (error) {
    renderStatus({}, false);
    pushLog(
      `[${new Date().toISOString()}] refresh failed: ${(error as Error).message}`,
    );
  } finally {
    screen.render();
  }
};

const interval = setInterval(refresh, refreshIntervalMs);

screen.key(["q", "C-c"], () => {
  clearInterval(interval);
  return process.exit(0);
});

screen.key(["r"], () => {
  refresh();
});

screen.render();
refresh();
