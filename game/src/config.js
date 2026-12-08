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
// REVISI 8 Des 14:34 WIB (referensi "ATUR TIM" Hadi, konsisten di dua
// gambar): Joko nomor 5 (bukan 3), Dedi nomor 5 (bukan 3).
export const NAMES = {
  home: { 1: 'Slamet', 2: 'Bambang', 5: 'Joko', 9: 'Agus', 10: 'Budi' },
  away: { 1: 'Rizky', 2: 'Andi', 5: 'Dedi', 9: 'Fajar', 10: 'Eko' },
};

// SKUAD 9 pemain per tim (8 Des 2026 — layar ATUR TIM, referensi Hadi).
// CPT = cepat, TBK = tembak, TKL = tekel (skala 40-94). Urutan = urutan
// tampil di daftar skuad referensi: kiper starter, kiper cadangan, lalu
// pemain lapangan starter, lalu cadangan.
// Cadangan Elang (Bagas/Rian/Yoga/Danu) dibuat fiktif gaya sama — Hadi
// boleh ganti nama/statistiknya; starter Elang tetap kanonis.
export const SQUADS = {
  home: [
    { num: 1, name: 'Slamet', cpt: 60, tbk: 40, tkl: 80 },
    { num: 12, name: 'Dimas', cpt: 74, tbk: 45, tkl: 70 },
    { num: 2, name: 'Bambang', cpt: 70, tbk: 60, tkl: 86 },
    { num: 5, name: 'Joko', cpt: 76, tbk: 68, tkl: 78 },
    { num: 9, name: 'Agus', cpt: 84, tbk: 82, tkl: 58 },
    { num: 10, name: 'Budi', cpt: 80, tbk: 88, tkl: 64 },
    { num: 4, name: 'Wawan', cpt: 64, tbk: 66, tkl: 92 },
    { num: 7, name: 'Ucup', cpt: 94, tbk: 62, tkl: 56 },
    { num: 11, name: 'Asep', cpt: 72, tbk: 94, tkl: 50 },
  ],
  away: [
    { num: 1, name: 'Rizky', cpt: 62, tbk: 42, tkl: 78 },
    { num: 12, name: 'Bagas', cpt: 72, tbk: 48, tkl: 68 },
    { num: 2, name: 'Andi', cpt: 71, tbk: 58, tkl: 84 },
    { num: 5, name: 'Dedi', cpt: 75, tbk: 66, tkl: 80 },
    { num: 9, name: 'Fajar', cpt: 83, tbk: 85, tkl: 56 },
    { num: 10, name: 'Eko', cpt: 79, tbk: 86, tkl: 62 },
    { num: 4, name: 'Rian', cpt: 66, tbk: 64, tkl: 90 },
    { num: 7, name: 'Yoga', cpt: 92, tbk: 60, tkl: 58 },
    { num: 11, name: 'Danu', cpt: 70, tbk: 92, tkl: 52 },
  ],
};

// MENTALITAS + PRESSING (8 Des 2026 — layar ATUR TIM, referensi Hadi).
// Keduanya MEMPENGARUHI permainan (bukan pajangan): mentalitas menggeser
// posisi bertahan/menyerang tim, pressing mengatur kecepatan pressing +
// seberapa cepat stamina terkuras (lihat world.js).
export const MENTALITIES = [
  { id: 'bertahan', name: 'Bertahan' },
  { id: 'seimbang', name: 'Seimbang' },
  { id: 'menyerang', name: 'Menyerang' },
];

export const PRESSINGS = [
  { id: 'santai', name: 'Santai' },
  { id: 'normal', name: 'Normal' },
  { id: 'ketat', name: 'Ketat' },
];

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
  // Batas kecepatan bola dinaikkan 900 -> 1200 (v12): tembakan power
  // penuh mencapai ~1160 (680 x 1,07 TBK x 1,6 power) dan tidak boleh
  // terpotong cap lama — AI tidak pernah melewati 900, jadi AI tidak
  // berubah; operan power penuh 840 juga tetap di bawah cap.
  maxSpeed: 1200,
  trailLength: 10,
};

// POWER BAR (v12 — perintah Hadi 8 Des 18:59 WIB): tahan X/Spasi untuk
// mengisi power, lepas untuk mengeksekusi. TAP (tekan-lepas cepat) =
// power 0 = perilaku persis seperti sebelum fitur (faktor 1,0), jadi
// AI yang memanggil passBall/shootBall tanpa argumen tidak berubah.
// Hold penuh: operan 1,5x, tembakan 1,6x + sedikit simpangan ekstra
// (risk/reward: makin keras, makin melenceng).
export const POWER = {
  chargeMs: 900, // waktu isi penuh (detik: 0,9)
  passMin: 1.0,
  passMax: 1.5,
  shootMin: 1.0,
  shootMax: 1.6,
  shootSpreadBonus: 0.25, // simpangan ekstra di power penuh
};

// SKILL GERAK (v12 — perintah Hadi 8 Des 19:01 WIB): stepover (tap C)
// + sprint burst (tahan Shift). Hanya pemain yang dikontrol (Harimau);
// AI tidak memakai keduanya, AI hanya merasakan efek stumble.
export const SKILLS = {
  stepoverCooldown: 2.0, // detik sebelum bisa stepover lagi
  stepoverDuration: 0.25, // durasi animasi sidestep
  stepoverRadius: 90, // jarak bek lawan yang kena stumble
  stepoverStumble: 0.5, // detik bek tidak bisa tekel
  stepoverStamina: 8, // biaya stamina sekali stepover
  burstSpeed: 1.4, // pengali kecepatan lari saat tahan Shift
  burstDrain: 2.0, // pengali drain stamina saat burst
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
