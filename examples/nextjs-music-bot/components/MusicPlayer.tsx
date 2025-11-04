'use client';

import { useRef, useEffect, useState } from 'react';

interface Track {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  status: 'queued' | 'processing' | 'ready' | 'failed';
  streamUrl?: string;
  addedAt: Date;
}

interface MusicPlayerProps {
  track: Track | null;
  onDownload?: (track: Track) => void;
}

export default function MusicPlayer({ track, onDownload }: MusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updateTime = () => setCurrentTime(audio.currentTime);
    const updateDuration = () => setDuration(audio.duration);

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('ended', () => setIsPlaying(false));

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('ended', () => setIsPlaying(false));
    };
  }, []);

  useEffect(() => {
    if (track?.streamUrl) {
      const audio = audioRef.current;
      if (audio) {
        audio.src = track.streamUrl;
        audio.load();
        setCurrentTime(0);
      }
    }
  }, [track?.streamUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;

    const newTime = parseFloat(e.target.value);
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;

    const newVolume = parseFloat(e.target.value);
    audio.volume = newVolume;
    setVolume(newVolume);
  };

  const formatTime = (seconds: number): string => {
    if (isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!track) {
    return (
      <div className="bg-[#181818] rounded-lg p-8 shadow-lg">
        <div className="text-center text-gray-400">
          <div className="text-6xl mb-4">🎵</div>
          <p className="text-xl mb-2">No track selected</p>
          <p className="text-sm">Add a track from the queue to start playing</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#181818] rounded-lg p-6 shadow-lg">
      {/* Track Info with Thumbnail */}
      <div className="mb-6">
        <div className="flex items-center gap-4 mb-4">
          {track.thumbnail ? (
            <img
              src={track.thumbnail}
              alt={track.title}
              className="w-24 h-24 rounded-lg object-cover"
            />
          ) : (
            <div className="w-24 h-24 rounded-lg bg-[#282828] flex items-center justify-center text-4xl">
              🎵
            </div>
          )}
          <div className="flex-1">
            <h2 className="text-xl font-bold text-white mb-1 line-clamp-2">{track.title}</h2>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${
                  track.status === 'ready'
                      ? 'bg-[#1d4ed8]/20 text-[#1d4ed8] border border-[#1d4ed8]/50'
                    : track.status === 'processing'
                    ? 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/50'
                    : track.status === 'failed'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/50'
                    : 'bg-gray-500/20 text-gray-300 border border-gray-500/50'
                }`}
              >
                {track.status}
              </span>
            </div>
          </div>
          {track.status === 'ready' && onDownload && (
            <button
              onClick={() => onDownload(track)}
              className="p-2 bg-[#282828] hover:bg-[#3a3a3a] rounded-full transition-colors"
              title="Download"
            >
              ⬇️
            </button>
          )}
        </div>
      </div>

      {/* Audio Player */}
      {track.status === 'ready' && track.streamUrl ? (
        <>
          <audio
            ref={audioRef}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            className="hidden"
          />

          {/* Progress Bar */}
          <div className="mb-4">
            <input
              type="range"
              min="0"
              max={duration || 0}
              value={currentTime}
              onChange={handleSeek}
              className="w-full h-1 bg-[#282828] rounded-lg appearance-none cursor-pointer accent-[#1d4ed8]"
              style={{
                background: `linear-gradient(to right, #1d4ed8 0%, #1d4ed8 ${(currentTime / duration) * 100}%, #282828 ${(currentTime / duration) * 100}%, #282828 100%)`
              }}
            />
            <div className="flex justify-between text-xs text-gray-400 mt-1">
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={togglePlay}
                className="w-14 h-14 bg-[#1d4ed8] hover:bg-[#2563eb] rounded-full flex items-center justify-center text-white text-2xl shadow-lg transition-all hover:scale-105"
              >
                {isPlaying ? '⏸️' : '▶️'}
              </button>
            </div>

            <div className="flex items-center gap-2 flex-1 justify-end max-w-xs">
              <span className="text-gray-400 text-sm">🔊</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={handleVolumeChange}
                className="flex-1 h-1 bg-[#282828] rounded-lg appearance-none cursor-pointer accent-[#1d4ed8]"
              />
            </div>
          </div>
        </>
      ) : (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">
            {track.status === 'processing' ? '⏳' : '❌'}
          </div>
          <p className="text-gray-400">
            {track.status === 'processing'
              ? 'Processing track... Please wait'
              : 'Track is not ready'}
          </p>
        </div>
      )}
    </div>
  );
}
