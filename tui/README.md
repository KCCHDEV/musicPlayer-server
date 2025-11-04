# Audio Hub TUI

Terminal UI for monitoring ingest, playback, cache usage, and system health.

## Scripts

- `bun run dev` – Launch the TUI with hot reload.
- `bun run start` – Production entrypoint.
- `bun run check` – Type-check the project.

## Keybindings (planned)

- `F1` Overview
- `F2` Ingest
- `F3` Playback
- `F4` Queues
- `F5` Cache
- `F6` Logs
- `r` Refresh now
- `/` Search
- `q` Quit

The implementation currently renders an overview screen with fake data sources and placeholders for the planned widgets.
