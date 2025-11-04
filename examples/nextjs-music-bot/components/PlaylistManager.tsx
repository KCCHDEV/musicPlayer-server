'use client';

import { useState, useEffect } from 'react';

interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  status: 'queued' | 'processing' | 'ready' | 'failed';
  streamUrl?: string;
  addedAt: Date;
}

interface PlaylistTrack {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  duration?: number;
  addedAt: string;
}

interface Playlist {
  id: string;
  name: string;
  description?: string;
  tracks: PlaylistTrack[];
  createdAt: string;
  updatedAt: string;
  userId: string;
  isPublic: boolean;
  shareId?: string;
}

interface PlaylistManagerProps {
  tracks: Track[];
}

export default function PlaylistManager({ tracks }: PlaylistManagerProps) {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistDescription, setPlaylistDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [userId] = useState(() => 'user-' + Date.now());

  useEffect(() => {
    loadPlaylists();
  }, []);

  const loadPlaylists = async () => {
    try {
      const response = await fetch(`/api/playlists?userId=${userId}`);
      const data = await response.json();
      setPlaylists(data.playlists || []);
    } catch (err) {
      console.error('Error loading playlists:', err);
    }
  };

  const createPlaylist = async () => {
    if (!playlistName.trim()) return;

    setLoading(true);
    try {
      const response = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playlistName,
          description: playlistDescription,
          userId,
          isPublic: true,
          tracks: [],
        }),
      });

      const data = await response.json();
      if (data.playlist) {
        setPlaylists([...playlists, data.playlist]);
        setPlaylistName('');
        setPlaylistDescription('');
        setShowCreateModal(false);
      }
    } catch (err) {
      console.error('Error creating playlist:', err);
    } finally {
      setLoading(false);
    }
  };

  const addTrackToPlaylist = async (playlistId: string, track: Track) => {
    try {
      const playlist = playlists.find(p => p.id === playlistId);
      if (!playlist) return;

      const playlistTrack: PlaylistTrack = {
        id: track.id,
        url: track.url,
        title: track.title,
        thumbnail: track.thumbnail,
        addedAt: new Date().toISOString(),
      };

      const response = await fetch(`/api/playlists/${playlistId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracks: [...playlist.tracks, playlistTrack],
        }),
      });

      const data = await response.json();
      if (data.playlist) {
        setPlaylists(playlists.map(p => p.id === playlistId ? data.playlist : p));
        if (selectedPlaylist?.id === playlistId) {
          setSelectedPlaylist(data.playlist);
        }
      }
    } catch (err) {
      console.error('Error adding track to playlist:', err);
    }
  };

  const deletePlaylist = async (playlistId: string) => {
    if (!confirm('Are you sure you want to delete this playlist?')) return;

    try {
      const response = await fetch(`/api/playlists/${playlistId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setPlaylists(playlists.filter(p => p.id !== playlistId));
        if (selectedPlaylist?.id === playlistId) {
          setSelectedPlaylist(null);
        }
      }
    } catch (err) {
      console.error('Error deleting playlist:', err);
    }
  };

  const copyShareLink = (shareId: string) => {
    const shareUrl = `${window.location.origin}?share=${shareId}`;
    navigator.clipboard.writeText(shareUrl);
    alert('Share link copied to clipboard!');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold text-white">Your Playlists</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-6 py-3 bg-[#1d4ed8] hover:bg-[#2563eb] text-white font-semibold rounded-full transition-colors"
        >
          + Create Playlist
        </button>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#181818] rounded-lg p-6 w-full max-w-md">
            <h3 className="text-xl font-bold text-white mb-4">Create New Playlist</h3>
            <div className="space-y-4">
              <input
                type="text"
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                placeholder="Playlist name"
                className="w-full px-4 py-3 bg-[#282828] border border-[#3a3a3a] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
              />
              <textarea
                value={playlistDescription}
                onChange={(e) => setPlaylistDescription(e.target.value)}
                placeholder="Description (optional)"
                rows={3}
                className="w-full px-4 py-3 bg-[#282828] border border-[#3a3a3a] rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#1db954] resize-none"
              />
              <div className="flex gap-3">
                <button
                  onClick={createPlaylist}
                  disabled={loading || !playlistName.trim()}
                  className="flex-1 px-4 py-3 bg-[#1d4ed8] hover:bg-[#2563eb] disabled:bg-[#2a2a2a] disabled:text-gray-500 text-white font-semibold rounded-lg transition-colors"
                >
                  {loading ? 'Creating...' : 'Create'}
                </button>
                <button
                  onClick={() => {
                    setShowCreateModal(false);
                    setPlaylistName('');
                    setPlaylistDescription('');
                  }}
                  className="px-4 py-3 bg-[#282828] hover:bg-[#3a3a3a] text-white font-semibold rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Playlists Grid */}
      {selectedPlaylist ? (
        <div>
          <button
            onClick={() => setSelectedPlaylist(null)}
            className="mb-4 text-[#1d4ed8] hover:text-[#2563eb] transition-colors"
          >
            ← Back to Playlists
          </button>
          <div className="bg-[#181818] rounded-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">{selectedPlaylist.name}</h3>
                {selectedPlaylist.description && (
                  <p className="text-gray-400">{selectedPlaylist.description}</p>
                )}
                <p className="text-sm text-gray-500 mt-1">
                  {selectedPlaylist.tracks.length} tracks
                </p>
              </div>
              <div className="flex gap-2">
                {selectedPlaylist.shareId && (
                  <button
                    onClick={() => copyShareLink(selectedPlaylist.shareId!)}
                    className="px-4 py-2 bg-[#282828] hover:bg-[#3a3a3a] text-white rounded-full transition-colors"
                  >
                    🔗 Share
                  </button>
                )}
                <button
                  onClick={() => deletePlaylist(selectedPlaylist.id)}
                  className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 rounded-full transition-colors"
                >
                  🗑️ Delete
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {selectedPlaylist.tracks.map((track) => (
                <div
                  key={track.id}
                  className="p-3 bg-[#282828] hover:bg-[#3a3a3a] rounded-lg flex items-center gap-3"
                >
                  {track.thumbnail ? (
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-12 h-12 rounded object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-[#3a3a3a] flex items-center justify-center">
                      🎵
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="text-white font-medium">{track.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {playlists.map((playlist) => (
            <div
              key={playlist.id}
              className="bg-[#181818] hover:bg-[#282828] rounded-lg p-6 cursor-pointer transition-all"
              onClick={() => setSelectedPlaylist(playlist)}
            >
              <h3 className="text-xl font-bold text-white mb-2">{playlist.name}</h3>
              {playlist.description && (
                <p className="text-gray-400 text-sm mb-3">{playlist.description}</p>
              )}
              <p className="text-gray-500 text-sm">{playlist.tracks.length} tracks</p>
            </div>
          ))}
          {playlists.length === 0 && (
            <div className="col-span-full text-center py-12 text-gray-400">
              <div className="text-4xl mb-4">📋</div>
              <p>No playlists yet. Create one to get started!</p>
            </div>
          )}
        </div>
      )}

      {/* Add Tracks to Playlist */}
      {selectedPlaylist && tracks.length > 0 && (
        <div className="bg-[#181818] rounded-lg p-6">
          <h3 className="text-xl font-bold text-white mb-4">Add Tracks to Playlist</h3>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {tracks.map((track) => (
              <div
                key={track.id}
                className="p-3 bg-[#282828] hover:bg-[#3a3a3a] rounded-lg flex items-center justify-between"
              >
                <div className="flex items-center gap-3 flex-1">
                  {track.thumbnail ? (
                    <img
                      src={track.thumbnail}
                      alt={track.title}
                      className="w-10 h-10 rounded object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded bg-[#3a3a3a] flex items-center justify-center">
                      🎵
                    </div>
                  )}
                  <p className="text-white text-sm truncate">{track.title}</p>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    addTrackToPlaylist(selectedPlaylist.id, track);
                  }}
                  className="px-4 py-2 bg-[#1d4ed8] hover:bg-[#2563eb] text-white text-sm rounded-full transition-colors"
                >
                  + Add
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

