// Shared helpers: icons, tiny i18n (EN/TH), toast, websocket with auto-reconnect.
const P = {
  play: 'M8 5v14l11-7z',
  pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
  next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
  prev: 'M6 6h2v12H6zM9.5 12l8.5 6V6z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  loop: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
  loop1: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.500v4H13z',
  stop: 'M6 6h12v12H6z',
  wave: 'M3 10h2v4H3zm4-4h2v12H7zm4-4h2v20h-2zm4 4h2v12h-2zm4 4h2v4h-2z',
  top: 'M7.400 15.400 12 10.800l4.600 4.600L18 14l-6-6-6 6zM4 4h16v2H4z',
  trash: 'M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.500l-1-1h-5l-1 1H5v2h14V4z',
  qr: 'M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h2v2h-2zm2 2h2v2h-2zm2-2h2v2h-2zm-4 4h2v2h-2zm4 0h2v4h-4v-2h2z',
};
export const icon = (n, cls = '') =>
  `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const STR = {
  en: {
    scan: 'Scan to request a song', clearSearch: 'Clear search', nowPlaying: 'Now playing', upNext: 'Up next', empty: 'The queue is empty — scan the QR code and add a song!',
    autoplay: 'Autoplay', 'repeat-all': 'Repeat all', 'repeat-one': 'Repeat one', off: 'Stop at end',
    start: 'Start the party', startHint: 'Tap once so the browser allows sound.', guests: 'guests', clear: 'Clear queue',
    playNow: 'Play now', playNext: 'Play next', remove: 'Remove', nothing: 'Nothing playing yet',
    autoNote: 'Auto-picked', searchPh: 'Search a song or paste a YouTube link', yourName: 'Your name (optional)',
    added: 'Added to the queue 🎶', duplicate: 'Already in the queue', rate_limited: 'Slow down a little…', guest_limit: 'You have too many songs in the queue',
    queue_full: 'Queue is full', search_failed: 'Search failed, try again', noResults: 'No results', offline: 'Reconnecting…', add: 'Add',
    trending: 'Search for any song to get started', requested: 'Requested by', host: 'Host', you: 'You', connected: 'Connected', listeners: 'in the car',
    tipTitle: 'Tip', skipErr: 'This video cannot be embedded — skipping.',
  },
  th: {
    scan: 'สแกนเพื่อขอเพลง', clearSearch: 'ล้างการค้นหา', nowPlaying: 'กำลังเล่น', upNext: 'คิวถัดไป', empty: 'ยังไม่มีเพลงในคิว — สแกน QR Code แล้วขอเพลงได้เลย!',
    autoplay: 'เล่นต่อเนื่องอัตโนมัติ', 'repeat-all': 'วนทั้งคิว', 'repeat-one': 'วนเพลงเดิม', off: 'หยุดเมื่อคิวหมด',
    start: 'เริ่มเปิดเพลง', startHint: 'แตะหนึ่งครั้งเพื่อให้เบราว์เซอร์อนุญาตเสียง', guests: 'คน', clear: 'ล้างคิว',
    playNow: 'เล่นเลย', playNext: 'เล่นถัดไป', remove: 'ลบ', nothing: 'ยังไม่มีเพลงที่เล่น',
    autoNote: 'ระบบเลือกให้', searchPh: 'ค้นหาเพลง หรือวางลิงก์ YouTube', yourName: 'ชื่อของคุณ (ไม่บังคับ)',
    added: 'เพิ่มเข้าคิวแล้ว 🎶', duplicate: 'เพลงนี้อยู่ในคิวแล้ว', rate_limited: 'ช้าลงหน่อยนะ…', guest_limit: 'คุณขอเพลงในคิวเยอะเกินไปแล้ว',
    queue_full: 'คิวเต็มแล้ว', search_failed: 'ค้นหาไม่สำเร็จ ลองใหม่อีกครั้ง', noResults: 'ไม่พบผลลัพธ์', offline: 'กำลังเชื่อมต่อใหม่…', add: 'เพิ่ม',
    trending: 'พิมพ์ชื่อเพลงเพื่อเริ่มค้นหา', requested: 'ขอโดย', host: 'เจ้าของรถ', you: 'คุณ', connected: 'เชื่อมต่อแล้ว', listeners: 'ในรถ',
    tipTitle: 'เคล็ดลับ', skipErr: 'วิดีโอนี้ฝังเล่นไม่ได้ — ข้ามให้แล้ว',
  },
};
const lang = (new URLSearchParams(location.search).get('lang') || navigator.language || 'en').toLowerCase().startsWith('th') ? 'th' : 'en';
document.documentElement.lang = lang;
export const t = (k) => STR[lang][k] ?? STR.en[k] ?? k;

let toastTimer;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

export function connect({ role, onState, onMessage, onStatus }) {
  let ws, retry = 0, closed = false;
  // crypto.randomUUID() only exists on HTTPS/localhost; guests open plain http://<LAN-IP>, so build the id ourselves.
  const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  let cid;
  try { cid = localStorage.cid || (localStorage.cid = rand()); } catch { cid = rand(); }
  const key = new URLSearchParams(location.search).get('key') || '';
  const api = {
    send: (m) => ws?.readyState === 1 && ws.send(JSON.stringify(m)),
    cid,
    close() { closed = true; ws?.close(); },
  };
  const open = () => {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?role=${role}&cid=${cid}&key=${encodeURIComponent(key)}`);
    ws.onopen = () => { retry = 0; onStatus?.(true); };
    ws.onclose = () => { onStatus?.(false); if (!closed) setTimeout(open, Math.min(1000 * 2 ** retry++, 8000)); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.state) onState?.(m.state);
      onMessage?.(m);
    };
  };
  open();
  return api;
}

// Footer credit (centered at the bottom of every page).
const CREDIT = {
  owner: 'krisadadev',
  ownerUrl: 'https://github.com/krisadadev',
  year: 2026,
  licenseUrl: 'https://github.com/krisadadev/KQPlay/blob/main/LICENSE',
};
export function credit() {
  const f = document.createElement('footer');
  f.className = 'credit';
  f.innerHTML =
    `<strong>KQPlay</strong> · © ${CREDIT.year} <a href="${CREDIT.ownerUrl}" target="_blank" rel="noopener noreferrer">${CREDIT.owner}</a> · ` +
    `<a href="${CREDIT.licenseUrl}" target="_blank" rel="noopener noreferrer">MIT License</a>`;
  (document.querySelector('.wrap') || document.body).append(f);
}
credit();
