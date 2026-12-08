// Kampung Derby: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const PITCH = { x: 70, y: 96, w: 1140, h: 556 };
export const GOAL = { mouthTop: 300, mouthBottom: 420, depth: 26 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

export const TEAM_HOME = { key: 'home', name: 'HARIMAU', short: 'HAR', colour: '#e5484d', dark: '#a92c30', trim: '#ffffff' };
export const TEAM_AWAY = { key: 'away', name: 'ELANG', short: 'ELA', colour: '#3b82f6', dark: '#1d4ed8', trim: '#fde68a' };

// Nama pemain (v3, Hadi 8 Des 08:07 WIB): satu kata, Indonesia/kampung,
// jadi data pemain — bukan teks tempelan screenshot.
export const NAMES = {
  home: { 1: 'Slamet', 2: 'Bambang', 3: 'Joko', 9: 'Agus', 10: 'Budi' },
  away: { 1: 'Rizky', 2: 'Andi', 3: 'Dedi', 9: 'Fajar', 10: 'Eko' },
};

export const PLAYER = {
  radius: 19,
  walkSpeed: 255,
  accel: 2100,
  tackleRange: 30,
  tackleCooldown: 1.6,
  shootCooldown: 1.2,
  passCooldown: 0.4,
  dribbleOffset: 28,
};

// STAMINA (RONDE 3, 8 Des 2026 — kritik #2 Gemini: tidak ada stamina).
// Sprint (>200) menguras 5/detik; di bawah itu stamina pulih 5/detik
// (jalan pelan/diam). Habis (0) = pemain melambat ke 55% sampai pulih
// di atas 30 (hysteresis, bukan on/off di 0).
export const STAMINA = {
  max: 100,
  sprintSpeed: 200,
  drain: 5,
  regen: 5,
  slowFactor: 0.55,
  recoverAt: 30,
};

export const BALL = {
  radius: 12,
  friction: 0.985,
  passSpeed: 560,
  shootSpeed: 680,
  maxSpeed: 900,
  trailLength: 10,
};

export const AI = {
  pressSpeed: 225,
  supportSpeed: 195,
  keeperSpeed: 330,
  keeperDive: 430,
  reaction: 0.25,
};

export const PALETTE = {
  grassA: '#34a047',
  grassB: '#2a8f3d',
  surround: '#1d5c2e',
  dirtA: '#a08050',
  dirtB: '#8d7a45',
  patch: 'rgba(96,140,70,0.4)',
  line: 'rgba(255,255,255,0.92)',
  stand: '#20242e',
  standRoof: '#161a23',
  crowdA: '#f4f4f5',
  crowdB: '#fbbf24',
  crowdC: '#60a5fa',
  crowdD: '#f472b6',
  panel: 'rgba(10,14,22,0.88)',
  panelEdge: '#fbbf24',
  text: '#f8fafc',
  muted: '#cbd5e1',
  gold: '#fbbf24',
  shadow: 'rgba(0,0,0,0.35)',
};

// FORMASI 5v5 (8 Des 2026 — Hadi: menu formasi ala game PS). Satu kiper +
// 4 pemain lapangan. 'spots' di world.js menentukan posisi awal + peran AI
// (bek lebih bertahan, penyerang lebih maju).
export const FORMATIONS = [
  { id: 'balanced', name: '2-2 SEIMBANG', style: 'Seimbang', desc: '2 bek · 2 penyerang — main aman di semua lini' },
  { id: 'diamond', name: '1-2-1 DIAMOND', style: 'Kontrol tengah', desc: '1 bek · 2 gelandang · 1 striker' },
  { id: 'attack', name: '1-3 MENYERANG', style: 'Serang habis-habisan', desc: '1 bek · 3 penyerang — gol atau kebobolan' },
  { id: 'defend', name: '3-1 BERTAHAN', style: 'Parkir bus', desc: '3 bek · 1 striker — sulit ditembus' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'kampung-derby.best';
