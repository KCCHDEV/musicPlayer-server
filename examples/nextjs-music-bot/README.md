# Next.js Music Bot Example

ตัวอย่าง Next.js application สำหรับสร้าง Discord Music Bot ที่สามารถ:
- ใส่ลิงค์ YouTube
- โหลดเพลงมาเล่น realtime
- แสดงคิวเพลง
- เล่นเพลงแบบ streaming

## Features

- 🎵 YouTube URL input
- 📋 Track queue management
- ▶️ Real-time audio streaming
- 🎨 Modern UI with gradient design
- ⚡ Auto-polling for track status

## Setup

### Prerequisites

**ต้องรัน Audio Hub API server ก่อน!**

1. ไปที่ root folder ของ project (`musicPlayer-server/`)
2. ตั้งค่า environment variables สำหรับ API server (ใน root folder หรือ `api/` folder):
```env
PORT=8744
SIGNING_SECRET=your-secret-key-here
BASE_PUBLIC_URL=http://localhost:8744
AUDIO_DIR=./data/audio
API_KEYS=your-api-key-here
```

   ✅ **ไฟล์ `.env` ได้ถูกตั้งค่าให้พร้อมแล้ว!**

3. รัน API server:
```bash
cd api
bun run dev
```

### Next.js Setup

1. **Install dependencies:**
```bash
npm install
# or
pnpm install
```

2. **Configure environment variables:**

   สร้างไฟล์ `.env.local` (หรือ `.env`) ใน folder `examples/nextjs-music-bot/`:
```env
AUDIO_HUB_API_URL=http://localhost:8744
AUDIO_HUB_API_KEY=your-api-key-here
PORT=6969
```

   ✅ **ไฟล์ `.env.local` ได้ถูกตั้งค่าให้พร้อมแล้ว!**
   
   - Web server รันที่ port **6969**
   - Audio Hub API รันที่ port **8744**

3. **Run the development server:**
```bash
npm run dev
# or
pnpm dev
```

4. **Open browser:**
```
http://localhost:6969
```

## Usage

1. เปิดหน้าเว็บ
2. ใส่ลิงค์ YouTube ลงในช่อง input
3. กด "Add Track" เพื่อเพิ่มเพลงเข้าคิว
4. ระบบจะโหลดและประมวลผลเพลงอัตโนมัติ
5. เมื่อเพลงพร้อมแล้ว (status = ready) จะสามารถกด Play ได้
6. เล่นเพลงได้เลย!

## Project Structure

```
nextjs-music-bot/
├── app/
│   ├── api/
│   │   ├── add-track/      # API route สำหรับเพิ่มเพลง
│   │   ├── track-status/   # API route สำหรับตรวจสอบสถานะ
│   │   └── wait-track/     # API route สำหรับรอให้เพลงพร้อม
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Main page
│   └── globals.css         # Global styles
├── components/
│   ├── MusicPlayer.tsx     # Audio player component
│   └── TrackQueue.tsx      # Queue list component
├── lib/
│   └── music_connect.ts    # Music Connect client SDK
└── package.json
```

## API Routes

### POST /api/add-track
เพิ่มเพลงเข้าคิว

**Request:**
```json
{
  "url": "https://youtube.com/watch?v=...",
  "guildId": "guild-123",
  "requestedBy": "user"
}
```

### GET /api/track-status?url=...
ตรวจสอบสถานะเพลง

### POST /api/wait-track
รอให้เพลงพร้อมเล่น

**Request:**
```json
{
  "url": "https://youtube.com/watch?v=...",
  "intervalMs": 2000,
  "timeoutMs": 120000,
  "maxAttempts": 60
}
```

## Requirements

- Next.js 14+
- **Audio Hub API server ต้องทำงานอยู่** (รันที่ port **8744**)
- Node.js 18+
- Bun (สำหรับรัน Audio Hub API server)

## Troubleshooting

### Error: POST /v1/queue/add 404

**ปัญหา:** Next.js ไม่สามารถเชื่อมต่อกับ Audio Hub API ได้

**วิธีแก้:**
1. ตรวจสอบว่า Audio Hub API server รันอยู่ที่ port **8744** หรือไม่
2. ตรวจสอบว่า `AUDIO_HUB_API_URL` ใน `.env.local` เป็น `http://localhost:8744` หรือไม่
3. ตรวจสอบว่า Next.js web server รันอยู่ที่ port **6969** หรือไม่
4. ตรวจสอบว่า API server มี environment variables ครบ (`SIGNING_SECRET`, `BASE_PUBLIC_URL`, etc.)
5. ทดสอบ API server โดยเข้า `http://localhost:8744/healthz` ใน browser

## Notes

- Client SDK (`lib/music_connect.ts`) สามารถ copy ไปใช้ใน project อื่นได้เลย
- UI ใช้ Tailwind CSS (ต้อง install tailwindcss ถ้ายังไม่มี)
- Audio player ใช้ HTML5 `<audio>` element

