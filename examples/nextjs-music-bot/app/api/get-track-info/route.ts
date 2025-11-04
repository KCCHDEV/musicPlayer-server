import { NextRequest, NextResponse } from 'next/server';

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

    // Extract video ID from YouTube URL
    let videoId: string | null = null;
    try {
      const urlObj = new URL(url);
      videoId = urlObj.searchParams.get('v');
    } catch {
      return NextResponse.json(
        { error: 'Invalid YouTube URL' },
        { status: 400 }
      );
    }

    if (!videoId) {
      return NextResponse.json(
        { error: 'Could not extract video ID from URL' },
        { status: 400 }
      );
    }

    // Use YouTube oEmbed API to get video info
    const oEmbedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const response = await fetch(oEmbedUrl);
    
    if (!response.ok) {
      throw new Error('Failed to fetch video info');
    }

    const data = await response.json();
    
    return NextResponse.json({
      title: data.title,
      thumbnail: data.thumbnail_url,
      author: data.author_name,
    });
  } catch (error) {
    console.error('Error getting track info:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Unknown error',
        title: null,
      },
      { status: 500 }
    );
  }
}

