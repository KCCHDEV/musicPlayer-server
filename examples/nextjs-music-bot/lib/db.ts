import { promises as fs } from 'fs';
import path from 'path';

const DB_FILE = path.join(process.cwd(), 'data', 'playlists.json');

export interface PlaylistTrack {
  id: string;
  url: string;
  title: string;
  thumbnail?: string;
  duration?: number;
  addedAt: string;
}

export interface Playlist {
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

interface Database {
  playlists: Playlist[];
}

async function ensureDbFile(): Promise<void> {
  const dbDir = path.dirname(DB_FILE);
  try {
    await fs.access(dbDir);
  } catch {
    await fs.mkdir(dbDir, { recursive: true });
  }
  
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify({ playlists: [] }, null, 2));
  }
}

export async function readDb(): Promise<Database> {
  await ensureDbFile();
  try {
    const data = await fs.readFile(DB_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { playlists: [] };
  }
}

export async function writeDb(data: Database): Promise<void> {
  await ensureDbFile();
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2));
}

export async function getAllPlaylists(userId?: string): Promise<Playlist[]> {
  const db = await readDb();
  if (userId) {
    return db.playlists.filter(p => p.userId === userId || p.isPublic);
  }
  return db.playlists.filter(p => p.isPublic);
}

export async function getPlaylistById(id: string): Promise<Playlist | null> {
  const db = await readDb();
  return db.playlists.find(p => p.id === id) || null;
}

export async function getPlaylistByShareId(shareId: string): Promise<Playlist | null> {
  const db = await readDb();
  return db.playlists.find(p => p.shareId === shareId) || null;
}

export async function createPlaylist(playlist: Omit<Playlist, 'id' | 'createdAt' | 'updatedAt'>): Promise<Playlist> {
  const db = await readDb();
  const newPlaylist: Playlist = {
    ...playlist,
    id: `playlist-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    shareId: playlist.shareId || `share-${Math.random().toString(36).substr(2, 12)}`,
  };
  db.playlists.push(newPlaylist);
  await writeDb(db);
  return newPlaylist;
}

export async function updatePlaylist(id: string, updates: Partial<Playlist>): Promise<Playlist | null> {
  const db = await readDb();
  const index = db.playlists.findIndex(p => p.id === id);
  if (index === -1) return null;
  
  db.playlists[index] = {
    ...db.playlists[index],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await writeDb(db);
  return db.playlists[index];
}

export async function deletePlaylist(id: string): Promise<boolean> {
  const db = await readDb();
  const index = db.playlists.findIndex(p => p.id === id);
  if (index === -1) return false;
  
  db.playlists.splice(index, 1);
  await writeDb(db);
  return true;
}

