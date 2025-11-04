import { resolve, isAbsolute, join, normalize, sep } from 'path';
import { randomUUID } from 'crypto';
import type { ElysiaInstance, AppServices } from '../types';

const isPathTraversal = (filePath: string, baseDir: string): boolean => {
  const normalizedBase = normalize(resolve(baseDir));
  const normalizedPath = normalize(resolve(baseDir, filePath));
  
  // ตรวจสอบว่า resolved path ยังอยู่ใน baseDir
  return !normalizedPath.startsWith(normalizedBase + sep) && 
         normalizedPath !== normalizedBase;
};

export const registerStreamRoutes = (app: ElysiaInstance): void => {
  app.get('/v1/stream/:token', async (context) => {
    const { params, services, set } = context as unknown as {
      params: { token?: string };
      services: AppServices;
      set: { status: number; headers: Record<string, string> };
    };
    const token = params?.token;
    
    if (!token || typeof token !== 'string' || token.length === 0) {
      set.status = 400;
      return { ok: false, error: 'invalid_token' };
    }

    const verification = services.signing.verify(token);

    if (!verification.ok || !verification.filePath || !verification.trackId) {
      set.status = verification.expired ? 410 : 403;
      return { ok: false, error: verification.expired ? 'expired' : 'invalid_token' };
    }

    const filePath = verification.filePath;
    
    // ป้องกัน path traversal
    if (isPathTraversal(filePath, services.config.audioDir)) {
      set.status = 403;
      return { ok: false, error: 'invalid_path' };
    }

    const resolved = isAbsolute(filePath)
      ? filePath
      : resolve(join(services.config.audioDir, normalize(filePath)));

    // ตรวจสอบอีกครั้งว่า resolved path อยู่ใน audioDir
    const normalizedBase = normalize(resolve(services.config.audioDir));
    const normalizedResolved = normalize(resolved);
    
    if (!normalizedResolved.startsWith(normalizedBase + sep) && 
        normalizedResolved !== normalizedBase) {
      set.status = 403;
      return { ok: false, error: 'invalid_path' };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const file = (globalThis as any).Bun.file(resolved);
    if (!(await file.exists())) {
      set.status = 404;
      return { ok: false, error: 'stream_not_found' };
    }

    const fileSize = file.size;
    const fileSizeMB = (fileSize / (1024 * 1024)).toFixed(2);
    const trackId = verification.trackId;
    
    // Get track info for logging
    const trackStatus = await services.queue.lookupByUrl(`dummy`); // We'll need to pass trackId instead
    // For now, get from trackId directly
    const connectionId = randomUUID();
    const trackTitle = 'Loading...'; // Will be enhanced later

    // Track connection
    services.metrics.incrementConnection(trackId);
    const activeConnections = services.metrics.getActiveConnections();
    const trackConnections = services.metrics.getConnectionsByTrack(trackId);

    console.log(`[stream] 🎵 Connection ${connectionId.substring(0, 8)}... | Track: ${trackId.substring(0, 8)}... | Action: Streaming | File: ${filePath} | Size: ${fileSizeMB} MB | Active: ${activeConnections} (this track: ${trackConnections})`);

    // Create a readable stream that tracks when it's closed
    const stream = file.stream();
    
    // Wrap stream to track when it ends
    // Note: We track connection on response creation, but decrement on stream end
    // Since Response stream doesn't have reliable close event, we'll track connection
    // but note that cleanup happens when client disconnects (handled by server)
    // For now, we'll decrement on the assumption that the stream will complete
    // A more robust solution would use AbortController or track via request lifecycle

    // Detect file type from extension
    const fileExt = filePath.split('.').pop()?.toLowerCase();
    let contentType = 'audio/mpeg'; // Default to MP3
    
    if (fileExt === 'opus' || fileExt === 'ogg') {
      contentType = 'audio/ogg';
    } else if (fileExt === 'mp3') {
      contentType = 'audio/mpeg';
    } else if (fileExt === 'm4a' || fileExt === 'mp4') {
      contentType = 'audio/mp4';
    }
    
    set.headers['Content-Type'] = contentType;
    set.headers['Accept-Ranges'] = 'bytes';
    set.headers['Cache-Control'] = 'public, max-age=3600';
    
    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Length': fileSize.toString(),
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=3600'
      }
    });
  });
};
