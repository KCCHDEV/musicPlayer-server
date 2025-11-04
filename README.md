# Audio Hub Monorepo

This directory hosts the MVP implementation for the Audio Hub described in the project brief. It is organised as a monorepo with discrete services that share common configuration via environment variables.

## Layout

- `api/` – Bun + Elysia HTTP gateway that handles queue management, signed stream URLs, and metrics snapshots.
- `worker/` – Background ingest workers responsible for pulling URLs from Redis, downloading source audio, transcoding to Opus, and updating cache metadata.
- `tui/` – Bun CLI terminal UI (neo-blessed) for live monitoring of queues, ingest/playback events, cache usage, and errors.
- `ops/` – Operational artefacts such as Docker Compose, infrastructure notes, and reverse-proxy examples.
- `data/audio/` – Local development cache directory for transcoded audio assets.

## Getting Started

1. Copy `.env.example` to `.env` and populate signing secrets and cache configuration. Redis is optional—leave `REDIS_URL` empty to run in in-memory (single-process) mode. If a URL is configured but unreachable, the API automatically falls back to the in-memory queue and logs a warning.
2. Install dependencies with `bun install` within each workspace (`api`, `worker`, `tui`).
3. Run `bun run dev` within `api` to start the HTTP server. If Redis is configured, run `bun run dev` inside `worker` for the ingest loop, and `bun run dev` inside `tui` to launch the monitor.

Each package exposes its own README with component-specific notes, scripts, and TODOs.
