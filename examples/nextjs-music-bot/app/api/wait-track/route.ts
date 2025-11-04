import { NextRequest, NextResponse } from 'next/server';
import { MusicConnect } from '@/lib/music_connect';

const musicClient = new MusicConnect({
  apiUrl: process.env.AUDIO_HUB_API_URL || 'http://localhost:8744',
  apiKey: process.env.AUDIO_HUB_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, intervalMs, timeoutMs, maxAttempts } = body;

    if (!url) {
      return NextResponse.json(
        { error: 'url is required' },
        { status: 400 }
      );
    }

    const status = await musicClient.waitForTrack(url, {
      intervalMs,
      timeoutMs,
      maxAttempts,
    });

    return NextResponse.json(status);
  } catch (error) {
    console.error('Error waiting for track:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Unknown error',
        ready: false 
      },
      { status: 500 }
    );
  }
}

