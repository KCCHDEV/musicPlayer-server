# Audio Hub API

Bun + Elysia service that exposes queueing endpoints, signed stream URLs, and operational metrics for Discord bot clients.

## Scripts

- `bun run dev` – Run the HTTP server with hot reload.
- `bun run start` – Run the server once (production entrypoint).
- `bun run check` – Type-check the project.

## Environment

The service consumes the shared monorepo `.env` file.

- `SIGNING_SECRET` – HMAC secret for signed stream URLs. **Required**
- `BASE_PUBLIC_URL` – Base URL used in token issuance. **Required**
- `AUDIO_DIR` – Local cache root used for streaming. Defaults to `../data/audio`
- `REDIS_URL` – Redis connection string. Optional; omit for single-process in-memory mode. When provided but unreachable, the API logs a warning and falls back to in-memory queues automatically.

## TODO (MVP)

- Implement request validation (zod/valibot).
- Add rate limiting middleware.
- Flesh out metrics snapshot aggregation and persistence.
- Harden signed URL verification and add audit logging.
