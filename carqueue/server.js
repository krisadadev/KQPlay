import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import { Innertube, Log } from 'youtubei.js';

Log.setLevel(Log.Level.NONE);
let ytPromise;
const getYT = () => (ytPromise ??= Innertube.create({ retrieve_player: false }).catch((e) => { ytPromise = null; throw e; }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST_KEY = process.env.HOST_KEY || randomBytes(6).toString('hex');
const MAX_QUEUE = 100;
const MAX_PER_GUEST = Number(process.env.MAX_PER_GUEST) || 10;
const HISTORY_SIZE = 30;

/* ------------------------------------------------------------------ state */
const state = {
  current: null, // { uid, id, title, channel, duration, thumb, by, auto }
  queue: [],
  history: [], // played videos (most recent last)
  mode: 'autoplay', // autoplay | repeat-all | repeat-one | off
  playing: false,
  seq: 0, // bumps whenever the host should (re)load a track
};

const own = (cid) => createHash('sha256').update(cid).digest('hex').slice(0, 12);
const pub = (q) => ({ ...q, by: q.by === 'host' || q.by === 'autoplay' ? q.by : own(q.by) });

const publicState = () => ({
  current: state.current && pub(state.current),
  queue: state.queue.map(pub),
  mode: state.mode,
  playing: state.playing,
  seq: state.seq,
  guests: [...wss.clients].filter((c) => c.role === 'guest').length,
});

/* --------------------------------------------------------------- helpers */
const fmt = (ms) => {
  const s = Math.floor((ms || 0) / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

const toTrack = (v, by = 'host', auto = false) => ({
  uid: randomUUID(),
  id: v.id,
  title: String(v.title || 'Unknown').slice(0, 200),
  channel: String(v.channel || '').slice(0, 100),
  duration: String(v.duration || '').slice(0, 12),
  thumb: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`,
  by,
  auto,
});

// Normalise the different node shapes youtubei.js returns into { id, title, channel, duration, seconds }
const fromVideoNode = (n) => ({
  id: n.video_id || n.id,
  title: n.title?.text ?? n.title,
  channel: n.author?.name,
  duration: n.duration?.text,
  seconds: n.duration?.seconds,
  live: n.is_live || n.badges?.some?.((b) => b.label === 'LIVE'),
});
const fromLockup = (n) => {
  const dur = n.content_image?.overlays?.flatMap((o) => o.badges || []).find((b) => /^\d+(:\d\d)+$/.test(b.text || ''))?.text;
  return {
    id: n.content_id,
    title: n.metadata?.title?.text,
    channel: n.metadata?.metadata?.metadata_rows?.[0]?.metadata_parts?.[0]?.text?.text,
    duration: dur,
    seconds: dur ? dur.split(':').reduce((a, x) => a * 60 + Number(x), 0) : 0,
    live: !dur,
  };
};

const ID_RE = /^[\w-]{11}$/;
const parseVideoId = (input) => {
  const s = String(input || '').trim();
  if (ID_RE.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12);
    const v = u.searchParams.get('v');
    if (v && ID_RE.test(v)) return v;
    const m = u.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{11})/);
    if (m) return m[1];
  } catch {}
  return null;
};

/* ------------------------------------------------------------- queue logic */
async function fetchAutoplay(seed) {
  if (!seed) return null;
  try {
    const yt = await getYT();
    const info = await yt.getInfo(seed.id);
    const recent = new Set([...state.history.map((h) => h.id), seed.id, ...state.queue.map((q) => q.id)]);
    const pick = (info.watch_next_feed || [])
      .filter((n) => n.type === 'LockupView' && n.content_type === 'VIDEO')
      .map(fromLockup)
      .find((v) => v.id && !recent.has(v.id) && !v.live && v.seconds > 0 && v.seconds < 15 * 60);
    return pick ? toTrack(pick, 'autoplay', true) : null;
  } catch (e) {
    console.warn('autoplay lookup failed:', e.message);
    return null;
  }
}

let advancing = false;
async function advance({ reason = 'ended' } = {}) {
  if (advancing) return;
  advancing = true;
  try {
    const prev = state.current;
    if (prev) {
      state.history.push(prev);
      state.history = state.history.slice(-HISTORY_SIZE);
    }

    if (prev && state.mode === 'repeat-one' && reason === 'ended') {
      state.current = { ...prev, uid: randomUUID() };
    } else if (state.queue.length) {
      state.current = state.queue.shift();
      if (prev && state.mode === 'repeat-all' && !prev.auto) {
        state.queue.push({ ...prev, uid: randomUUID() });
      }
    } else if (prev && state.mode === 'repeat-all') {
      state.current = { ...prev, uid: randomUUID() };
    } else if (state.mode === 'autoplay') {
      state.current = await fetchAutoplay(prev);
    } else {
      state.current = null;
    }
    state.playing = !!state.current;
    state.seq++;
  } finally {
    advancing = false;
    broadcast();
  }
}

function enqueue(track) {
  if (!state.current && !state.queue.length) {
    state.current = track;
    state.playing = true;
    state.seq++;
    return;
  }
  state.queue.push(track);
}

/* ------------------------------------------------------------------- http */
const app = express();
app.set('trust proxy', false);

const isLoopback = (req) => {
  const a = req.socket.remoteAddress || '';
  const local = a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
  return local && !req.headers['x-forwarded-for'];
};
const isHost = (req, key) => isLoopback(req) || (key && key === HOST_KEY);

function lanIp() {
  for (const list of Object.values(networkInterfaces())) {
    for (const n of list || []) {
      if (n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')) return n.address;
    }
  }
  return 'localhost';
}
const joinUrl = () => (process.env.PUBLIC_URL || `http://${lanIp()}:${PORT}`).replace(/\/$/, '') + '/join';

app.get('/', (req, res) => {
  if (isHost(req, req.query.key)) return res.sendFile(path.join(__dirname, 'public', 'host.html'));
  res.redirect('/join');
});
app.get(['/join', '/join/'], (_req, res) => res.sendFile(path.join(__dirname, 'public', 'join.html')));
app.use(express.static(path.join(__dirname, 'public'), { index: false }));

app.get('/api/info', async (_req, res) => {
  const url = joinUrl();
  const qr = await QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#0b0b12', light: '#ffffff' } });
  res.json({ url, qr });
});

const searchCache = new Map();
app.get('/api/search', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 120);
  if (!q) return res.json([]);
  const hit = searchCache.get(q.toLowerCase());
  if (hit && Date.now() - hit.t < 5 * 60_000) return res.json(hit.data);
  try {
    let data;
    const yt = await getYT();
    const id = parseVideoId(q);
    if (id) {
      const b = (await yt.getBasicInfo(id)).basic_info;
      data = [toTrack({ id, title: b.title, channel: b.author, duration: fmt((b.duration || 0) * 1000) })];
    } else {
      const res = await yt.search(q, { type: 'video' });
      data = res.results
        .filter((n) => n.type === 'Video')
        .map(fromVideoNode)
        .filter((v) => v.id && !v.live)
        .slice(0, 15)
        .map((v) => toTrack(v));
    }
    searchCache.set(q.toLowerCase(), { t: Date.now(), data });
    if (searchCache.size > 200) searchCache.delete(searchCache.keys().next().value);
    res.json(data);
  } catch (e) {
    console.warn('search failed:', e.message);
    res.status(502).json({ error: 'search_failed' });
  }
});

/* -------------------------------------------------------------- websocket */
const server = createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname !== '/ws') return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.role = url.searchParams.get('role') === 'host' && isHost(req, url.searchParams.get('key')) ? 'host' : 'guest';
    ws.cid = String(url.searchParams.get('cid') || '').slice(0, 40) || randomUUID();
    wss.emit('connection', ws, req);
  });
});

function broadcast() {
  const msg = JSON.stringify({ t: 'state', state: publicState() });
  for (const c of wss.clients) if (c.readyState === 1) c.send(msg);
}

const buckets = new Map(); // cid -> { n, reset }
const rateOk = (cid) => {
  const now = Date.now();
  const b = buckets.get(cid) || { n: 0, reset: now + 10_000 };
  if (now > b.reset) { b.n = 0; b.reset = now + 10_000; }
  b.n++;
  buckets.set(cid, b);
  return b.n <= 6;
};

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ t: 'hello', role: ws.role, me: own(ws.cid), state: publicState() }));
  broadcast();

  ws.on('message', async (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    const err = (code) => ws.send(JSON.stringify({ t: 'error', code }));
    const host = ws.role === 'host';

    switch (m.t) {
      case 'add': {
        if (!rateOk(ws.cid)) return err('rate_limited');
        const id = parseVideoId(m.video?.id);
        if (!id) return err('bad_video');
        if (state.queue.length >= MAX_QUEUE) return err('queue_full');
        const mine = state.queue.filter((q) => q.by === ws.cid).length;
        if (!host && mine >= MAX_PER_GUEST) return err('guest_limit');
        if (state.queue.some((q) => q.id === id) || state.current?.id === id) return err('duplicate');
        const track = toTrack({ ...m.video, id }, host ? 'host' : ws.cid);
        track.byName = String(m.name || '').slice(0, 24);
        enqueue(track);
        ws.send(JSON.stringify({ t: 'added', id }));
        return broadcast();
      }
      case 'remove': {
        const i = state.queue.findIndex((q) => q.uid === m.uid);
        if (i < 0) return;
        if (!host && state.queue[i].by !== ws.cid) return err('forbidden');
        state.queue.splice(i, 1);
        return broadcast();
      }
      /* ---- host only below ---- */
      case 'ended':
      case 'error':
        if (!host || m.uid !== state.current?.uid) return;
        return advance({ reason: m.t });
      case 'next':
        if (!host) return err('forbidden');
        return advance({ reason: 'skip' });
      case 'prev': {
        if (!host) return err('forbidden');
        const back = state.history.pop();
        if (!back) return;
        if (state.current) state.queue.unshift(state.current);
        state.current = { ...back, uid: randomUUID() };
        state.playing = true;
        state.seq++;
        return broadcast();
      }
      case 'playing':
        if (!host) return;
        if (state.playing === !!m.value) return;
        state.playing = !!m.value;
        return broadcast();
      case 'mode':
        if (!host || !['autoplay', 'repeat-all', 'repeat-one', 'off'].includes(m.value)) return;
        state.mode = m.value;
        return broadcast();
      case 'playNow': {
        if (!host) return err('forbidden');
        const i = state.queue.findIndex((q) => q.uid === m.uid);
        if (i < 0) return;
        const [t] = state.queue.splice(i, 1);
        if (state.current) state.history.push(state.current);
        state.current = t;
        state.playing = true;
        state.seq++;
        return broadcast();
      }
      case 'playNext': {
        if (!host) return err('forbidden');
        const i = state.queue.findIndex((q) => q.uid === m.uid);
        if (i > 0) state.queue.unshift(...state.queue.splice(i, 1));
        return broadcast();
      }
      case 'clear':
        if (!host) return err('forbidden');
        state.queue = [];
        return broadcast();
    }
  });

  ws.on('close', broadcast);
});

// keep idle connections (mobile browsers) alive
setInterval(() => { for (const c of wss.clients) if (c.readyState === 1) c.ping(); }, 25_000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  🎵 CarQueue is running\n`);
  console.log(`  Host (player):  http://localhost:${PORT}`);
  console.log(`  Guests join:    ${joinUrl()}`);
  console.log(`  Remote host:    http://${lanIp()}:${PORT}/?key=${HOST_KEY}\n`);
});
