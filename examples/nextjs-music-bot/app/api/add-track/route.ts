import { NextRequest, NextResponse } from 'next/server';
import { MusicConnect } from '@/lib/music_connect';

const apiUrl = process.env.AUDIO_HUB_API_URL || 'http://localhost:8744';
const apiKey = process.env.AUDIO_HUB_API_KEY;

// Debug logging
if (process.env.NODE_ENV === 'development') {
  console.log('[add-track] Audio Hub API URL:', apiUrl);
  console.log('[add-track] API Key:', apiKey ? '***' : 'not set');
}

const musicClient = new MusicConnect({
  apiUrl,
  apiKey,
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, guildId, requestedBy } = body;

    if (!url || !guildId) {
      return NextResponse.json(
        { error: 'url and guildId are required' },
        { status: 400 }
      );
    }

    const result = await musicClient.addTrack({
      url,
      guildId,
      requestedBy,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error adding track:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

