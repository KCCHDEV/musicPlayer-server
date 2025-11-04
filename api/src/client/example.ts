/**
 * Example usage of AudioHubClient
 * 
 * Run with: bun run src/client/example.ts
 */

import { AudioHubClient, AudioHubError, AudioHubTimeoutError } from './index';

async function main() {
  // Initialize client
  const client = new AudioHubClient({
    baseUrl: process.env.AUDIO_HUB_URL || 'http://localhost:3000',
    apiKey: process.env.AUDIO_HUB_API_KEY,
    timeout: 30000,
  });

  try {
    // 1. Health check
    console.log('=== Health Check ===');
    const health = await client.healthCheck();
    console.log('API Status:', health.ok ? '✅ OK' : '❌ Failed');
    console.log('Redis:', health.redis_ok === true ? '✅ OK' : health.redis_ok === false ? '❌ Failed' : '⚠️ Not configured');
    console.log('Uptime:', health.uptime_sec, 'seconds');
    console.log();

    // 2. Add track to queue
    console.log('=== Adding Track to Queue ===');
    const trackUrl = 'https://youtube.com/watch?v=dQw4w9WgXcQ';
    const addResult = await client.queueAdd({
      guild_id: 'example-guild-123',
      url: trackUrl,
      requested_by: 'example-user-456',
    });

    if (!addResult.ok) {
      console.error('Failed to add track:', addResult.error);
      return;
    }

    console.log('✅ Track added to queue');
    console.log('Track ID:', addResult.track_id);
    console.log('Status:', addResult.status);
    console.log();

    // 3. Check track status
    console.log('=== Checking Track Status ===');
    const status = await client.getTrackStatus(trackUrl);
    
    if (status.ready) {
      console.log('✅ Track is ready!');
      console.log('Track ID:', status.track_id);
      console.log('Stream URL:', status.stream?.url);
      console.log('Expires at:', status.stream?.expires_at);
    } else {
      console.log('⏳ Track is not ready yet');
      console.log('Status:', status.status);
      console.log('Track ID:', status.track_id);
    }
    console.log();

    // 4. Wait for track (if not ready)
    if (!status.ready && status.status !== 'failed') {
      console.log('=== Waiting for Track to be Ready ===');
      try {
        const readyStatus = await client.waitForTrack(trackUrl, {
          intervalMs: 2000, // Check every 2 seconds
          timeoutMs: 120000, // Timeout after 2 minutes
          maxAttempts: 60, // Maximum 60 attempts
        });

        console.log('✅ Track is now ready!');
        console.log('Stream URL:', readyStatus.stream?.url);
        console.log('Expires at:', readyStatus.stream?.expires_at);
      } catch (error) {
        if (error instanceof AudioHubTimeoutError) {
          console.error('⏱️ Track processing took too long');
        } else {
          console.error('❌ Error waiting for track:', error);
        }
      }
      console.log();
    }

    // 5. Get metrics
    console.log('=== Metrics ===');
    const metrics = await client.getMetricsSummary();
    console.log('Uptime:', metrics.uptime_sec, 'seconds');
    console.log('Version:', metrics.version);
    console.log('Active streams:', metrics.active_streams);
    console.log('Errors (last 5min):', metrics.errors_last_5m);
    console.log('Cache files:', metrics.cache_files);
    console.log('Cache size:', (metrics.cache_bytes / 1024 / 1024).toFixed(2), 'MB');
    console.log();

    // 6. Top queues
    console.log('=== Top Queues ===');
    const topQueues = await client.getTopQueues();
    if (topQueues.length > 0) {
      topQueues.slice(0, 5).forEach((queue, index) => {
        console.log(`${index + 1}. Guild ${queue.guildId}: ${queue.length} tracks`);
      });
    } else {
      console.log('No queues found');
    }
    console.log();

    // 7. Recent ingest events
    console.log('=== Recent Ingest Events ===');
    const ingestEvents = await client.getRecentIngestEvents();
    if (ingestEvents.length > 0) {
      ingestEvents.slice(0, 5).forEach((event) => {
        const status = event.status === 'success' ? '✅' : '❌';
        const duration = (event.durationMs / 1000).toFixed(2);
        console.log(`${status} Track ${event.trackId.substring(0, 8)}... (${duration}s)`);
      });
    } else {
      console.log('No recent ingest events');
    }

  } catch (error) {
    if (error instanceof AudioHubTimeoutError) {
      console.error('❌ Request timeout:', error.message);
    } else if (error instanceof AudioHubError) {
      console.error('❌ API Error:', error.message);
      if (error.statusCode) {
        console.error('Status code:', error.statusCode);
      }
      if (error.response) {
        console.error('Response:', error.response);
      }
    } else {
      console.error('❌ Unexpected error:', error);
    }
    process.exit(1);
  }
}

// Run example
if (import.meta.main) {
  main().catch(console.error);
}
