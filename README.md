# 🎵 CarQueue

> Scan a QR code, request a YouTube song, and let everyone in the car share one playlist.
> สแกน QR Code → ขอเพลง → เข้าคิวเล่นต่อกันอัตโนมัติ เหมาะกับทริปขึ้นรถไปเที่ยว

One device (a phone, tablet or laptop connected to the car speakers) runs the **player**.
Everyone else scans the QR code on its screen and **requests songs from their own phone**. When the queue runs out, CarQueue keeps the music going like normal YouTube autoplay — or repeats, if you prefer.

## Features

- 📱 **QR-code join** — no app, no account, no install for guests
- 🔎 **Search or paste a link** — search YouTube by name (Thai and any other language) or paste a YouTube URL
- 📜 **Shared live queue** — updates instantly on every device via WebSocket
- ♾️ **When the queue ends** — *Autoplay* (related songs), *Repeat all*, *Repeat one*, or *Stop*
- 🎛️ **Host controls** — play/pause, next, previous, play now, play next, remove, clear (keyboard: `Space`, `←`, `→`)
- 🙋 **Guest controls** — add songs, remove your own, optional display name
- 🛡️ **Basic abuse protection** — per-guest limits, rate limiting, duplicate detection, host-only controls
- 🌗 **Modern responsive UI** — phone, tablet, desktop/TV; English and Thai (auto-detected)
- 🔑 **No API key needed**

## Windows one-click install

1. Download/clone this repo.
2. Double-click **`install.cmd`** — installs Node.js (if missing) and dependencies, and adds a **CarQueue** shortcut to your Desktop and Start Menu.
3. Double-click the **CarQueue** shortcut (or `start.cmd`) — the server starts and your browser opens the player.
4. To remove it, double-click **`uninstall.cmd`** — removes the shortcuts and dependencies, and optionally the whole folder. (Node.js is left in place.)

## Quick start (any OS)

Requires [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/<your-username>/carqueue.git
cd carqueue
npm install
npm start
```

1. On the playback device, open **http://localhost:3000** and tap **Start the party**.
2. Guests on the **same Wi-Fi / phone hotspot** scan the QR code shown there.
3. Request songs. Enjoy the ride!

> **On the road:** turn on your phone's hotspot, connect the playback laptop/tablet to it, and have friends join the same hotspot. No internet-facing server is required — only the playback device needs internet to stream YouTube.

## Configuration

| Variable        | Default            | Description |
|-----------------|--------------------|-------------|
| `PORT`          | `3000`             | HTTP port |
| `PUBLIC_URL`    | auto (LAN IP)      | URL encoded in the QR code, e.g. a tunnel `https://my-car.example.com` |
| `HOST_KEY`      | random per start   | Lets a non-local device open the host page via `/?key=<HOST_KEY>` |
| `MAX_PER_GUEST` | `10`               | Max queued songs per guest |

```bash
PORT=8080 PUBLIC_URL=https://my-car.example.com npm start
```

## How it works

```
 Guest phones ──HTTP /api/search──▶ ┌──────────────┐ ──▶ YouTube (youtubei.js, no API key)
      │                              │ Node server  │
      └────── WebSocket (queue) ────▶│ Express + ws │◀──── WebSocket ──── Host page (YouTube IFrame Player)
                                     └──────────────┘
```

- `server.js` — Express + `ws`. Owns the queue/state, search endpoint, autoplay logic and the QR code.
- `public/host.html` — player screen (YouTube IFrame API), QR code, queue and controls.
- `public/join.html` — mobile-first guest page: search, add, personal queue.
- Only the host page (loopback or `HOST_KEY`) may control playback; guests can only add and remove their own songs.

## Notes & limitations

- Search uses YouTube's unofficial web interface through [`youtubei.js`](https://github.com/LuanRT/YouTube.js). It may need an `npm update` if YouTube changes its responses.
- Some videos disallow embedding; CarQueue detects that and skips them automatically.
- Playback happens through the official YouTube embedded player. This project is not affiliated with YouTube/Google.
- A browser needs one tap on **Start the party** before it will play sound (autoplay policy).
- State is in memory — restarting the server clears the queue.

## Roadmap ideas

- Vote-to-skip, per-guest rooms, saved playlists
- Docker image and PWA install
- Lyrics display

## License

[MIT](LICENSE)

---

## 🇹🇭 สำหรับคนไทย

1. ติดตั้ง [Node.js](https://nodejs.org) (เวอร์ชัน 18 ขึ้นไป)
2. `npm install` แล้ว `npm start`
3. เปิด `http://localhost:3000` บนเครื่องที่ต่อลำโพงรถ แล้วกด **Start the party / เริ่มเปิดเพลง**
4. เพื่อนๆ เชื่อม Wi-Fi หรือฮอตสปอตเดียวกัน แล้วสแกน QR Code บนหน้าจอ เพื่อค้นหาและขอเพลง
5. เมื่อคิวหมด ระบบเล่นเพลงที่เกี่ยวข้องต่อเนื่องให้ (เปลี่ยนเป็นวนซ้ำหรือหยุดได้ที่ปุ่มโหมดบนหน้า Host)

หน้าเว็บจะแสดงภาษาไทยอัตโนมัติถ้าเบราว์เซอร์ตั้งเป็นภาษาไทย (หรือเติม `?lang=th`)
