'use client';

interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  status: 'queued' | 'processing' | 'ready' | 'failed';
  streamUrl?: string;
  addedAt: Date;
}

interface TrackQueueProps {
  tracks: Track[];
  onPlayTrack: (track: Track) => void;
  currentTrack: Track | null;
  onDownload?: (track: Track) => void;
}

export default function TrackQueue({ tracks, onPlayTrack, currentTrack, onDownload }: TrackQueueProps) {
  if (tracks.length === 0) {
    return (
      <div className="bg-[#181818] rounded-lg p-6 shadow-lg">
        <h2 className="text-xl font-bold text-white mb-4">Queue</h2>
        <div className="text-center text-gray-400 py-8">
          <div className="text-4xl mb-2">🎵</div>
          <p>No tracks in queue</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#181818] rounded-lg p-6 shadow-lg">
      <h2 className="text-xl font-bold text-white mb-4">
        Queue ({tracks.length})
      </h2>
      <div className="space-y-2 max-h-[600px] overflow-y-auto">
        {tracks.map((track, index) => {
          const isCurrent = currentTrack?.id === track.id;
          const canPlay = track.status === 'ready' && track.streamUrl;

          return (
            <div
              key={track.id}
              className={`p-3 rounded-lg transition-all cursor-pointer ${
                isCurrent
                  ? 'bg-[#1d4ed8]/20 border border-[#1d4ed8]/50'
                  : 'bg-[#282828] hover:bg-[#3a3a3a] border border-transparent'
              }`}
            >
              <div className="flex items-center gap-3">
                {track.thumbnail ? (
                  <img
                    src={track.thumbnail}
                    alt={track.title}
                    className="w-12 h-12 rounded object-cover flex-shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-[#3a3a3a] flex items-center justify-center text-xl flex-shrink-0">
                    🎵
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <h3 className={`font-semibold truncate ${isCurrent ? 'text-[#1d4ed8]' : 'text-white'}`}>
                    {track.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        track.status === 'ready'
                          ? 'bg-[#1d4ed8]/20 text-[#1d4ed8]'
                          : track.status === 'processing'
                          ? 'bg-yellow-500/20 text-yellow-300'
                          : track.status === 'failed'
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-gray-500/20 text-gray-300'
                      }`}
                    >
                      {track.status}
                    </span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded text-xs bg-[#1d4ed8]/20 text-[#1d4ed8]">
                        Now Playing
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {canPlay && (
                    <>
                      <button
                        onClick={() => onPlayTrack(track)}
                        disabled={isCurrent}
                        className={`p-2 rounded-full transition-colors ${
                          isCurrent
                            ? 'bg-[#1d4ed8]/20 text-[#1d4ed8] cursor-default'
                            : 'bg-[#282828] hover:bg-[#3a3a3a] text-white'
                        }`}
                        title="Play"
                      >
                        ▶️
                      </button>
                      {onDownload && (
                        <button
                          onClick={() => onDownload(track)}
                          className="p-2 bg-[#282828] hover:bg-[#3a3a3a] rounded-full transition-colors text-white"
                          title="Download"
                        >
                          ⬇️
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
