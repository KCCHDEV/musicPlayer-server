import { NextRequest, NextResponse } from 'next/server';
import { MusicConnect } from '@/lib/music_connect';

const musicClient = new MusicConnect({
  apiUrl: process.env.AUDIO_HUB_API_URL || 'http://localhost:8744',
  apiKey: process.env.AUDIO_HUB_API_KEY,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url } = body;

    if (!url) {
      return NextResponse.json(
        { error: 'url is required' },
        { status: 400 }
      );
    }

    // Get track status
    const status = await musicClient.getTrackStatus(url);
    
    if (!status.ready || !status.streamUrl) {
      return NextResponse.json(
        { error: 'Track is not ready yet' },
        { status: 400 }
      );
    }

    // Return the stream URL for download
    return NextResponse.json({
      downloadUrl: status.streamUrl,
      trackId: status.trackId,
    });
  } catch (error) {
    console.error('Error getting download URL:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

