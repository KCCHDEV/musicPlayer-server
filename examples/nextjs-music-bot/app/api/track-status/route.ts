import { NextRequest, NextResponse } from 'next/server';
import { MusicConnect } from '@/lib/music_connect';

const musicClient = new MusicConnect({
  apiUrl: process.env.AUDIO_HUB_API_URL || 'http://localhost:8744',
  apiKey: process.env.AUDIO_HUB_API_KEY,
});

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json(
        { error: 'url parameter is required' },
        { status: 400 }
      );
    }

    const status = await musicClient.getTrackStatus(url);

    return NextResponse.json(status);
  } catch (error) {
    console.error('Error getting track status:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

