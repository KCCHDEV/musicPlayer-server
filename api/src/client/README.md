# Audio Hub Client SDK

Client library สำหรับเชื่อมต่อ Audio Hub API

## Installation

```typescript
import { AudioHubClient } from './client';
```

## Usage

### Basic Setup

```typescript
import { AudioHubClient } from './client';

const client = new AudioHubClient({
  baseUrl: 'http://localhost:3000',
  apiKey: 'your-api-key-here', // Optional
  timeout: 30000, // Optional, default 30 seconds
});
```

### Add Track to Queue

```typescript
const result = await client.queueAdd({
  guild_id: '123456789',
  url: 'https://youtube.com/watch?v=dQw4w9WgXcQ',
  requested_by: 'user123', // Optional
});

console.log(`Track ID: ${result.track_id}`);
console.log(`Status: ${result.status}`);
```

### Check Track Status

```typescript
const status = await client.getTrackStatus('https://youtube.com/watch?v=dQw4w9WgXcQ');

if (status.ready) {
  console.log('Track is ready!');
  console.log(`Stream URL: ${status.stream?.url}`);
  console.log(`Expires at: ${status.stream?.expires_at}`);
} else {
  console.log(`Track status: ${status.status}`);
}
```

### Wait for Track to be Ready

```typescript
try {
  const status = await client.waitForTrack(url, {
    intervalMs: 2000, // Check every 2 seconds
    timeoutMs: 120000, // Timeout after 2 minutes
    maxAttempts: 60, // Maximum 60 attempts
  });

  console.log('Track is ready:', status.stream?.url);
} catch (error) {
  if (error instanceof AudioHubTimeoutError) {
    console.error('Track took too long to process');
  } else {
    console.error('Error:', error.message);
  }
}
```

### Get Metrics

```typescript
// Get summary
const summary = await client.getMetricsSummary();
console.log(`Uptime: ${summary.uptime_sec}s`);
console.log(`Active streams: ${summary.active_streams}`);
console.log(`Errors last 5min: ${summary.errors_last_5m}`);

// Get recent ingest events
const ingestEvents = await client.getRecentIngestEvents();
console.log(`Recent ingests: ${ingestEvents.length}`);

// Get active playback
const playback = await client.getActivePlayback();
console.log(`Active playback: ${playback.length}`);

// Get top queues
const topQueues = await client.getTopQueues();
console.log('Top queues:', topQueues);
```

### Health Check

```typescript
const health = await client.healthCheck();
console.log(`API OK: ${health.ok}`);
console.log(`Redis OK: ${health.redis_ok}`);
console.log(`Uptime: ${health.uptime_sec}s`);
```

### Error Handling

```typescript
import { AudioHubClient, AudioHubError, AudioHubTimeoutError } from './client';

try {
  const result = await client.queueAdd({
    guild_id: '123',
    url: 'invalid-url',
  });
} catch (error) {
  if (error instanceof AudioHubTimeoutError) {
    console.error('Request timeout');
  } else if (error instanceof AudioHubError) {
    console.error(`API Error (${error.statusCode}):`, error.message);
    console.error('Response:', error.response);
  } else {
    console.error('Unknown error:', error);
  }
}
```

## Complete Example

```typescript
import { AudioHubClient } from './client';

async function main() {
  const client = new AudioHubClient({
    baseUrl: process.env.AUDIO_HUB_URL || 'http://localhost:3000',
    apiKey: process.env.AUDIO_HUB_API_KEY,
  });

  try {
    // Check health
    const health = await client.healthCheck();
    console.log('API is healthy:', health.ok);

    // Add track
    const addResult = await client.queueAdd({
      guild_id: 'my-guild-id',
      url: 'https://youtube.com/watch?v=example',
      requested_by: 'my-user-id',
    });

    console.log(`Queued track: ${addResult.track_id}`);

    // Wait for processing
    const status = await client.waitForTrack('https://youtube.com/watch?v=example', {
      intervalMs: 1000,
      timeoutMs: 60000,
    });

    console.log('Track ready!');
    console.log(`Stream URL: ${status.stream?.url}`);
  } catch (error) {
    console.error('Error:', error);
  }
}

main();
```

## API Reference

### `AudioHubClient`

#### Constructor

```typescript
new AudioHubClient(config: AudioHubClientConfig)
```

#### Methods

- `healthCheck()` - Check API health
- `queueAdd(request: QueueAddRequest)` - Add track to queue
- `getTrackStatus(url: string)` - Get track status by URL
- `waitForTrack(url, options?)` - Poll until track is ready
- `getMetricsSummary()` - Get metrics summary
- `getRecentIngestEvents()` - Get recent ingest events
- `getActivePlayback()` - Get active playback
- `getTopQueues()` - Get top queues by depth
- `getStreamUrl(status)` - Helper to get stream URL from status

### Types

See `types.ts` for complete type definitions.

