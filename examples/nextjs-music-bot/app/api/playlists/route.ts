import { NextRequest, NextResponse } from 'next/server';
import { getAllPlaylists, createPlaylist, Playlist } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId') || 'default';
    
    const playlists = await getAllPlaylists(userId);
    return NextResponse.json({ playlists });
  } catch (error) {
    console.error('Error getting playlists:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, description, userId, isPublic, tracks } = body;

    if (!name || !userId) {
      return NextResponse.json(
        { error: 'name and userId are required' },
        { status: 400 }
      );
    }

    const playlist = await createPlaylist({
      name,
      description,
      userId,
      isPublic: isPublic ?? true,
      tracks: tracks || [],
    });

    return NextResponse.json({ playlist });
  } catch (error) {
    console.error('Error creating playlist:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

