'use client';

import { useState, useEffect } from 'react';
import MusicPlayer from '@/components/MusicPlayer';
import TrackQueue from '@/components/TrackQueue';
import PlaylistManager from '@/components/PlaylistManager';

interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  status: 'queued' | 'processing' | 'ready' | 'failed';
  streamUrl?: string;
  addedAt: Date;
}

export default function Home() {
  const [url, setUrl] = useState('');
  const [tracks, setTracks] = useState<Track[]>([]);
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guildId] = useState(() => `guild-${Date.now()}`);
  const [showPlaylists, setShowPlaylists] = useState(false);

  useEffect(() => {
    // Check for share link in URL
    const urlParams = new URLSearchParams(window.location.search);
    const shareId = urlParams.get('share');
    if (shareId) {
      loadSharedPlaylist(shareId);
    }
  }, []);

  const loadSharedPlaylist = async (shareId: string) => {
    try {
      const response = await fetch(`/api/playlists/share/${shareId}`);
      const data = await response.json();
      if (data.playlist) {
        // Convert playlist tracks to tracks format and add to queue
        const playlistTracks: Track[] = data.playlist.tracks.map((pt: any) => ({
          id: pt.id,
          url: pt.url,
          title: pt.title,
          thumbnail: pt.thumbnail,
          status: 'queued' as const,
          addedAt: new Date(pt.addedAt),
        }));
        setTracks(playlistTracks);
        setShowPlaylists(true);
        // Poll status for all tracks
        playlistTracks.forEach(track => pollTrackStatus(track));
      }
    } catch (err) {
      console.error('Error loading shared playlist:', err);
    }
  };

  const fetchTrackInfo = async (url: string): Promise<{ title: string; thumbnail?: string }> => {
    try {
      const response = await fetch(`/api/get-track-info?url=${encodeURIComponent(url)}`);
      const data = await response.json();
      return {
        title: data.title || extractVideoTitle(url),
        thumbnail: data.thumbnail,
      };
    } catch {
      return {
        title: extractVideoTitle(url),
      };
    }
  };

  const addTrack = async () => {
    if (!url.trim()) {
      setError('Please enter a YouTube URL');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch track info first
      const trackInfo = await fetchTrackInfo(url.trim());

      // Add track to queue
      const response = await fetch('/api/add-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          guildId,
          requestedBy: 'user',
        }),
      });

      const result = await response.json();

      if (!result.ok) {
        throw new Error(result.error || 'Failed to add track');
      }

      // Create track object with real title
      const newTrack: Track = {
        id: result.trackId || `track-${Date.now()}`,
        url: url.trim(),
        title: trackInfo.title,
        thumbnail: trackInfo.thumbnail,
        status: 'queued',
        addedAt: new Date(),
      };

      setTracks((prev) => [...prev, newTrack]);
      setUrl('');

      // Start polling for track status
      pollTrackStatus(newTrack);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add track');
    } finally {
      setLoading(false);
    }
  };

  const pollTrackStatus = async (track: Track) => {
    try {
      // First check status
      let statusResponse = await fetch(`/api/track-status?url=${encodeURIComponent(track.url)}`);
      let status = await statusResponse.json();

      if (status.ready) {
        updateTrackStatus(track.id, 'ready', status.streamUrl);
        return;
      }

      // Wait for track to be ready
      const waitResponse = await fetch('/api/wait-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: track.url,
          intervalMs: 2000,
          timeoutMs: 120000,
          maxAttempts: 60,
        }),
      });

      const waitStatus = await waitResponse.json();

      if (waitStatus.ready) {
        updateTrackStatus(track.id, 'ready', waitStatus.streamUrl);
      } else {
        updateTrackStatus(track.id, 'failed');
      }
    } catch (err) {
      console.error('Error polling track status:', err);
      updateTrackStatus(track.id, 'failed');
    }
  };

  const updateTrackStatus = (id: string, status: Track['status'], streamUrl?: string) => {
    setTracks((prev) =>
      prev.map((track) =>
        track.id === id ? { ...track, status, streamUrl } : track
      )
    );
  };

  const playTrack = (track: Track) => {
    if (track.status === 'ready' && track.streamUrl) {
      setCurrentTrack(track);
    }
  };

  const extractVideoTitle = (url: string): string => {
    try {
      const urlObj = new URL(url);
      const videoId = urlObj.searchParams.get('v');
      return videoId ? `YouTube Video ${videoId}` : 'Unknown Track';
    } catch {
      return 'Unknown Track';
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      addTrack();
    }
  };

  const downloadTrack = async (track: Track) => {
    if (track.status !== 'ready' || !track.streamUrl) {
      alert('Track is not ready yet');
      return;
    }

    try {
      const response = await fetch('/api/download-track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: track.url }),
      });

      const data = await response.json();
      if (data.downloadUrl) {
        const link = document.createElement('a');
        link.href = data.downloadUrl;
        link.download = `${track.title}.mp3`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (err) {
      alert('Failed to download track');
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] text-white">
      {/* Header */}
      <div className="bg-[#181818] border-b border-[#282828] sticky top-0 z-50">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <h1 className="text-2xl font-bold text-white">Spotify Music</h1>
              <button
                onClick={() => setShowPlaylists(!showPlaylists)}
                className="px-4 py-2 bg-[#282828] hover:bg-[#3a3a3a] rounded-full text-sm font-medium transition-colors"
              >
                {showPlaylists ? '🎵 Music' : '📋 Playlists'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8 max-w-7xl">
        {showPlaylists ? (
          <PlaylistManager tracks={tracks} />
        ) : (
          <>
            {/* Search Bar */}
            <div className="mb-8">
              <div className="bg-[#181818] rounded-lg p-4 shadow-lg">
                <div className="flex gap-4">
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Search or paste YouTube URL..."
                    className="flex-1 px-4 py-3 bg-[#282828] border border-[#3a3a3a] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8] focus:border-transparent"
                  />
                  <button
                    onClick={addTrack}
                    disabled={loading}
                    className="px-8 py-3 bg-[#1d4ed8] hover:bg-[#2563eb] disabled:bg-[#2a2a2a] disabled:text-gray-500 text-white font-semibold rounded-lg transition-colors shadow-lg"
                  >
                    {loading ? 'Adding...' : 'Add Track'}
                  </button>
                </div>
                {error && (
                  <div className="mt-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200 text-sm">
                    {error}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Music Player */}
              <div className="lg:col-span-2">
                <MusicPlayer track={currentTrack} onDownload={downloadTrack} />
              </div>

              {/* Track Queue */}
              <div className="lg:col-span-1">
                <TrackQueue 
                  tracks={tracks} 
                  onPlayTrack={playTrack} 
                  currentTrack={currentTrack}
                  onDownload={downloadTrack}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
