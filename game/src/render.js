// Broadcast render: kamera TV gaya FC25 — lapangan dilihat dari samping agak
// tinggi (oblique ~30 derajat), bukan top-down datar. Dunia simulasi tetap
// top-down (world.js tidak berubah); file ini hanya memproyeksikan koordinat
// dunia ke layar: garis jauh lebih pendek + lebih tinggi, garis dekat lebih
// panjang + lebih rendah, pemain digambar sebagai figur utuh dengan skala
// menurut kedalaman. Canvas 2D, 1280x720.
import { BALL, FIELD, FORMATIONS, GOAL, MATCH_SECONDS, NAMES, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';
import { FONT, PALETTE } from './config.js';
import { formationSpots } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_SELECT_TEAM = 'select-team';
export const SCREEN_SELECT_FORMATION = 'select-formation';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Layout layar pilih (dipakai render + hit-test klik di main.js).
export const SELECT_LAYOUT = {
  teamCards: [
    { x: 140, y: 140, w: 460, h: 300 },
    { x: 680, y: 140, w: 460, h: 300 },
  ],
  nextBtn: { x: 1010, y: 618, w: 220, h: 56 },
  formationCards: [
    { x: 660, y: 140, w: 560, h: 92 },
    { x: 660, y: 244, w: 560, h: 92 },
    { x: 660, y: 348, w: 560, h: 92 },
    { x: 660, y: 452, w: 560, h: 92 },
  ],
  startBtn: { x: 1010, y: 618, w: 220, h: 56 },
};

// Skor dengan tim yang dipilih pemain di kiri (ikut urutan tim pilihan).
function userScorePair(state) {
  const user = state.userTeam ?? TEAM_HOME;
  const opp = user === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
  const userScore = user === TEAM_HOME ? state.score.home : state.score.away;
  const oppScore = user === TEAM_HOME ? state.score.away : state.score.home;
  return { user, opp, userScore, oppScore };
}

// ---- Proyeksi broadcast -------------------------------------------------
// REVISI PINGGIRAN v3 (BRUTUS C+A, 8 Des 08:04 WIB): zoom kamera — rumput
// menyentuh tepi kiri-kanan dan bawah frame. Garis jauh (y dunia = 96) di
// layar y=168, lebar 1128; garis dekat (y dunia = 652) di layar y=720
// (tepi bawah frame), lebar 1280 penuh. Skala pemain 0.66 (jauh) sampai
// 1.12 (dekat). Kedua gawang tetap utuh: tiang gawang jatuh ~32-48px dari
// tepi kiri-kanan (cek: mulut y 300-420 -> half 592-608 -> tiang x 32-48
// kiri, 1232-1248 kanan; jaring menjorok 30px ke luar -> ujung ~2px dari
// tepi, tidak terpotong).
const FAR_Y = 168;
const NEAR_Y = 720;
const FAR_HALF = 564;
const NEAR_HALF = 640;

function project(wx, wy) {
  const t = Math.max(0, Math.min(1, (wy - PITCH.y) / PITCH.h));
  const y = FAR_Y + (NEAR_Y - FAR_Y) * Math.pow(t, 1.06);
  const half = FAR_HALF + (NEAR_HALF - FAR_HALF) * t;
  const x = 640 + (wx - 640) * (half / (PITCH.w / 2));
  // RONDE 3 (8 Des 2026): skala 0.80-1.30 (lama 0.66-1.12, +~20%) —
  // kritik #1 Gemini: pemain sisi jauh cuma ~35px. Hanya s yang berubah;
  // proyeksi x/y TIDAK berubah, jadi kedua gawang tetap di tempatnya.
  const s = 0.80 + 0.50 * t;
  return { x, y, s, t };
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- Langit, lampu, tribun ----------------------------------------------
const CROWD_COLS = ['#f4f4f5', '#fbbf24', '#60a5fa', '#f472b6', '#a78bfa', '#34d399', '#f87171', '#e7e5e4'];

function crowdColour(i) {
  return CROWD_COLS[i % CROWD_COLS.length];
}

function drawSkyAndStands(ctx, state, t) {
  // Langit malam (diperdalam sedikit di v3 supaya zona atas tenang).
  const sky = ctx.createLinearGradient(0, 0, 0, 70);
  sky.addColorStop(0, '#070d1f');
  sky.addColorStop(1, '#141d3a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, 72);
  // Menara lampu sorot (v3): DUA menara di x=440 dan x=840 — SENGAJA jauh
  // dari score bug (x 16-268, y 14-50): tidak ada glow di belakang bug.
  // Glow lembut, radius kecil, supaya langit tetap gelap tenang.
  for (const lx of [440, 840]) {
    const g = ctx.createRadialGradient(lx, 14, 4, lx, 14, 110);
    g.addColorStop(0, 'rgba(255,250,220,0.55)');
    g.addColorStop(0.3, 'rgba(255,244,190,0.16)');
    g.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 110, 0, 220, 130);
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx - 2, 18, 4, 42);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(lx - 24, 8, 48, 10);
  }
  // Tribun: dasar gelap + kerumunan penonton.
  ctx.fillStyle = '#232839';
  ctx.fillRect(0, 58, FIELD.width, 110);
  ctx.fillStyle = '#1a1e2c';
  ctx.fillRect(0, 58, FIELD.width, 8);
  // Siluet kampung (v3, zona atas): atap rumah + kubah + menara, warna
  // sangat gelap tanpa teks. Celah x 0-300 dibiarkan kosong supaya area di
  // belakang score bug tetap gelap polos.
  ctx.fillStyle = '#0b1120';
  const roofs = [
    [330, 46, 64, 18], [410, 40, 52, 24], [480, 48, 70, 16], [570, 42, 56, 22],
    [700, 46, 66, 18], [790, 40, 54, 24], [870, 48, 68, 16], [970, 42, 58, 22],
    [1060, 46, 64, 18], [1150, 40, 56, 24],
  ];
  for (const [hx, hy, hw, hh] of roofs) {
    ctx.fillRect(hx, hy + hh * 0.4, hw, 64 - hy - hh * 0.4);
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy + hh * 0.4);
    ctx.lineTo(hx + hw / 2, hy);
    ctx.lineTo(hx + hw + 4, hy + hh * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  // Kubah + menara masjid kecil di tengah (x 640), siluet saja.
  ctx.beginPath();
  ctx.arc(640, 56, 16, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(624, 56, 32, 8);
  ctx.fillRect(668, 30, 5, 34);
  ctx.beginPath();
  ctx.arc(670.5, 28, 5, Math.PI, 0);
  ctx.fill();
  // Jendela kampung: 4 titik redup saja, bukan warna terang.
  ctx.fillStyle = 'rgba(251,191,36,0.45)';
  for (const [wx, wy] of [[352, 54], [502, 56], [722, 54], [1092, 56]]) {
    ctx.fillRect(wx, wy, 2, 2);
  }
  for (let row = 0; row < 5; row++) {
    const y = 74 + row * 18;
    for (let x = 8; x < FIELD.width - 8; x += 11) {
      const i = Math.floor(x / 11) + row * 131;
      const bounce = state.crowd > 0.6 && (i % 4 === 0) ? Math.abs(Math.sin(t * 9 + i)) * 4 * state.crowd : 0;
      // REAKSI TRIBUN saat gol (BRUTUS #1, 8 Des 08:44 WIB — tribun di shot
      // gol harus BERBEDA dari kickoff): saat crowd >= 0.9 (shot gol) dan
      // ada goalTeam, seksi di belakang gawang yang kebobolan bersorak —
      // titik lebih terang, terangkat 8px, kedua tangan ke atas. Kickoff
      // (crowd 0.3, goalTeam null) dan full-time tidak kena.
      const cheering = state.crowd >= 0.9 && !!state.goalTeam
        && (state.goalTeam === TEAM_HOME ? x > 940 : x < 340);
      const lift = cheering ? 8 : 0;
      ctx.fillStyle = cheering ? (i % 3 === 0 ? '#fef9c3' : '#ffffff') : crowdColour(i);
      ctx.beginPath();
      ctx.arc(x, y - bounce - lift - 3, cheering ? 3.8 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 3, y - bounce - lift, 6, 7);
      if (cheering) {
        // Kedua tangan ke atas.
        ctx.strokeStyle = crowdColour(i);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - 2, y - bounce - lift - 4);
        ctx.lineTo(x - 5, y - bounce - lift - 11);
        ctx.moveTo(x + 2, y - bounce - lift - 4);
        ctx.lineTo(x + 5, y - bounce - lift - 11);
        ctx.stroke();
      }
    }
  }
  // Spanduk tribun.
  ctx.fillStyle = '#a92c30';
  ctx.fillRect(470, 96, 340, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HARIMAU FC', 640, 110);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(140, 100, 190, 22);
  ctx.fillStyle = '#fde68a';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('KAMPUNG DERBY', 235, 112);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(950, 100, 190, 22);
  ctx.fillStyle = '#1f2937';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('ELANG FC', 1045, 112);
  // Papan iklan garis jauh (antara tribun dan lapangan).
  drawAdBoards(ctx, 150, 168, 17, 11);
}

const ADS = ['WARUNG KOPI MBAH SLAMET', 'KAMPUNG DERBY', 'TOKO KELONTONG BU RT', 'HARIMAU FC', 'ELANG FC', 'BENGKEL MOTOR JAYA'];

function drawAdBoards(ctx, y0, y1, h, fontPx) {
  const n = 6;
  const w = FIELD.width / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#111827';
    ctx.fillRect(i * w + 1, y0, w - 2, h);
    ctx.fillStyle = i % 2 === 0 ? '#1f2937' : '#fbbf24';
    ctx.font = `bold ${fontPx}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ADS[i], i * w + w / 2, y0 + h / 2 + 0.5);
  }
}

// ---- Lapangan ------------------------------------------------------------
// Garis potong (mowing stripes) + sedikit tekstur, deterministik.
const NOISE_DOTS = [];
{
  let seed = 1234567;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 260; i++) {
    NOISE_DOTS.push({ x: PITCH.x + rnd() * PITCH.w, y: PITCH.y + rnd() * PITCH.h, r: 1 + rnd() * 1.6, a: 0.05 + rnd() * 0.08 });
  }
}

function pitchQuad(ctx, x0, y0, x1, y1) {
  const a = project(x0, y0);
  const b = project(x1, y0);
  const c = project(x1, y1);
  const d = project(x0, y1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
}

function pitchPoly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([wx, wy], i) => {
    const p = project(wx, wy);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

function drawPitch(ctx) {
  // v3: TIDAK ADA lagi apron hitam bawah — rumput keliling (surround, lebih
  // gelap dari lajur) mengisi seluruh area y 168-720 sampai tepi frame,
  // jadi tidak ada zona hitam polos di kiri-kanan/bawah lapangan.
  ctx.fillStyle = PALETTE.surround;
  ctx.fillRect(0, FAR_Y, FIELD.width, FIELD.height - FAR_Y);
  // Rumput: 10 lajur potong berselang-seling.
  for (let i = 0; i < 10; i++) {
    const x0 = PITCH.x + (i * PITCH.w) / 10;
    const x1 = PITCH.x + ((i + 1) * PITCH.w) / 10;
    ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    pitchQuad(ctx, x0, PITCH.y, x1, PITCH.y + PITCH.h);
    ctx.fill();
  }
  // Tekstur halus.
  for (const d of NOISE_DOTS) {
    const p = project(d.x, d.y);
    ctx.fillStyle = `rgba(0,0,0,${d.a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Garis lapangan putih tegas.
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  pitchQuad(ctx, PITCH.x, PITCH.y, PITCH.x + PITCH.w, PITCH.y + PITCH.h);
  ctx.stroke();
  // Garis tengah.
  ctx.beginPath();
  let a = project(PITCH.x + PITCH.w / 2, PITCH.y);
  let b = project(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // Lingkaran tengah.
  ctx.beginPath();
  for (let i = 0; i <= 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const p = project(PITCH.x + PITCH.w / 2 + Math.cos(ang) * 78, PITCH.y + PITCH.h / 2 + Math.sin(ang) * 78);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  a = project(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  ctx.beginPath();
  ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Kotak penalti, kotak kecil, titik penalti, busur, dan sudut.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    pitchPoly(ctx, [[x0, PITCH.y + 118], [x0 + dir * 150, PITCH.y + 118], [x0 + dir * 150, PITCH.y + PITCH.h - 118], [x0, PITCH.y + PITCH.h - 118]]);
    ctx.stroke();
    pitchPoly(ctx, [[x0, PITCH.y + 198], [x0 + dir * 62, PITCH.y + 198], [x0 + dir * 62, PITCH.y + PITCH.h - 198], [x0, PITCH.y + PITCH.h - 198]]);
    ctx.stroke();
    a = project(x0 + dir * 108, PITCH.y + PITCH.h / 2);
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Busur penalti: ujung-ujungnya HARUS berhenti tepat di garis kotak
    // penalti (x = 150 dari garis gawang), TIDAK menembus ke dalam kotak.
    // Sudut ujung dihitung dari geometri, bukan sapuan tetap 60 derajat:
    // cos(a) = (150 - 108) / 62 -> a = 47,4 derajat. Puncak busur (x = 170)
    // TIDAK diubah — kedalaman busur tetap seperti semula.
    const arcHalf = Math.acos((150 - 108) / 62);
    ctx.beginPath();
    for (let i = 0; i <= 16; i++) {
      const ang = (side === 0 ? -arcHalf : Math.PI - arcHalf) + (i / 16) * (2 * arcHalf);
      const p = project(x0 + dir * 108 + Math.cos(ang) * 62, PITCH.y + PITCH.h / 2 + Math.sin(ang) * 62);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  for (const [cx, cy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const ang = (i / 8) * (Math.PI / 2);
      const sx = cx === PITCH.x ? 1 : -1;
      const sy = cy === PITCH.y ? 1 : -1;
      const p = project(cx + sx * Math.cos(ang) * 14, cy + sy * Math.sin(ang) * 14);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  // v3: papan iklan garis dekat DIHAPUS — rumput kini menyentuh tepi bawah
  // frame, dan BRUTUS melarang pagar/papan di tepi bawah. Papan iklan garis
  // jauh (di drawSkyAndStands) tetap ada.
  // Vignette hangat (v3): sudut-sudut digelapkan lembut supaya pinggiran
  // lebih tenang dari lapangan; pemain/gawang digambar sesudah ini sehingga
  // tetap terang. Score bug + banner digambar sesudah ini juga.
  const vig = ctx.createRadialGradient(640, 430, 380, 640, 430, 780);
  vig.addColorStop(0, 'rgba(26,16,2,0)');
  vig.addColorStop(1, 'rgba(26,16,2,0.20)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

// ---- Gawang ---------------------------------------------------------------
function goalPosts(side) {
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const top = project(gx, GOAL.mouthTop);
  const bot = project(gx, GOAL.mouthBottom);
  return { top, bot, gx };
}

function drawGoalBack(ctx, side) {
  const { top, bot } = goalPosts(side);
  const dir = side === 0 ? -1 : 1;
  // Jaring: kotak kecil yang menjorok keluar lapangan.
  const depth = 30;
  ctx.fillStyle = 'rgba(248,250,252,0.35)';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bot.x, bot.y);
  ctx.lineTo(bot.x + dir * depth, bot.y - 6);
  ctx.lineTo(top.x + dir * depth, top.y - 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const f = i / 4;
    ctx.beginPath();
    ctx.moveTo(top.x + (bot.x - top.x) * f, top.y + (bot.y - top.y) * f);
    ctx.lineTo(top.x + (bot.x - top.x) * f + dir * depth, top.y + (bot.y - top.y) * f - 6);
    ctx.stroke();
  }
}

function drawGoalFront(ctx, side) {
  const { top, bot } = goalPosts(side);
  const hTop = 38 * top.s;
  const hBot = 38 * bot.s;
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  // Tiang.
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x, top.y - hTop);
  ctx.moveTo(bot.x, bot.y);
  ctx.lineTo(bot.x, bot.y - hBot);
  ctx.stroke();
  // Mistar.
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - hTop);
  ctx.lineTo(bot.x, bot.y - hBot);
  ctx.stroke();
}

// ---- Pemain: figur utuh ---------------------------------------------------
function drawPlayer(ctx, p, t) {
  const pos = project(p.x, p.y);
  const s = pos.s;
  const H = 62 * s; // tinggi figur
  const moving = Math.hypot(p.vx, p.vy) > 40;
  const ph = t * 14 + p.num * 2.1;
  const swing = moving ? Math.sin(ph) * 7 * s : 0;
  const dir = Math.abs(p.fx) >= 0.35 ? Math.sign(p.fx) : 1;
  const front = Math.abs(p.fx) < 0.35;
  const isGk = p.role === 'GK';
  const shirt = isGk ? '#facc15' : p.team.colour;
  const shirtDark = isGk ? '#a16207' : p.team.dark;
  const shorts = isGk ? '#1f2937' : '#f8fafc';
  const skin = '#e8b98a';
  const lift = p.celebrate ? -7 * s : 0;

  // Bayangan elips di bawah kaki.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 2, 15 * s, 4.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (p.lying) {
    // Kiper BENAR-BENAR BERLUTUT (perbaikan 8 Des 09:0x WIB — cabang lama
    // GAGAL: kepala di -54s + kaos -48s = tinggi total SAMA dengan berdiri,
    // hanya kakinya yang beda, jadi crop-zoom parent + BRUTUS membuktikan
    // kiper tetap terlihat berdiri. Cabang baru ini MEMENDEKKAN figur:
    // kepala di -37s, total tinggi ~44s vs 62s berdiri (~30% lebih
    // pendek), lutut MENYENTUH tanah, betis TERLIPAT horizontal di tanah.
    // Nomor punggung tetap menghadap kamera (counter-scale). Nama di atas
    // kepala ikut turun via figH (lihat nameY di bawah).
    const goalDir = p.team === TEAM_HOME ? -1 : 1; // gawang sendiri: kiri (home) / kanan (away)
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2, 18 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(goalDir, 1);
    ctx.lineCap = 'round';
    // Paha pendek: dari pinggul ke lutut (hampir vertikal).
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -12 * s);
    ctx.lineTo(-6 * s, -3 * s);
    ctx.moveTo(4 * s, -12 * s);
    ctx.lineTo(6 * s, -3 * s);
    ctx.stroke();
    // Betis TERLIPAT: garis horizontal di tanah, ke belakang (local -x =
    // menjauhi gawang = ke arah tengah lapangan).
    ctx.beginPath();
    ctx.moveTo(-4 * s, -2 * s);
    ctx.lineTo(-15 * s, -1 * s);
    ctx.moveTo(4 * s, -2 * s);
    ctx.lineTo(-7 * s, -1 * s);
    ctx.stroke();
    // Sepatu di ujung betis terlipat.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(-15 * s, -1 * s, 4.5 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(-7 * s, -1 * s, 4.5 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lutut (tempurung) MENYENTUH tanah: y -3.5s, r 3.5s -> dasar di y 0.
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(-6 * s, -3.5 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.arc(6 * s, -3.5 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Celana di pinggul.
    ctx.fillStyle = shorts;
    ctx.fillRect(-7 * s, -15 * s, 14 * s, 6 * s);
    // Badan (kaos) + outline gelap tipis — LEBIH PENDEK: -31s..-14s.
    ctx.fillStyle = shirt;
    ctx.strokeStyle = shirtDark;
    ctx.lineWidth = 1.5;
    roundRect(ctx, -8 * s, -31 * s, 16 * s, 17 * s, 3 * s);
    ctx.fill();
    ctx.stroke();
    // Nomor — tanpa cermin (counter-scale), tegak menghadap kamera.
    ctx.save();
    ctx.scale(goalDir, 1);
    ctx.fillStyle = isGk ? '#1f2937' : p.team.trim;
    ctx.font = `bold ${Math.max(9, 11 * s)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), 0, -22.5 * s);
    ctx.restore();
    // Lengan tertekuk ke atas, tangan ke muka.
    ctx.strokeStyle = shirt;
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(-7 * s, -29 * s);
    ctx.lineTo(-12 * s, -34 * s);
    ctx.lineTo(-5 * s, -39 * s);
    ctx.moveTo(7 * s, -29 * s);
    ctx.lineTo(12 * s, -34 * s);
    ctx.lineTo(5 * s, -39 * s);
    ctx.stroke();
    // Kepala + rambut, outline tipis — pusat -37s (bukan -54s).
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(1.5 * s, -37 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(1.5 * s, -38.5 * s, 6.5 * s, Math.PI, Math.PI * 2);
    ctx.fill();
    // Kedua tangan menutup muka.
    ctx.fillStyle = skin;
    ctx.strokeStyle = 'rgba(0,0,0,0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-2.5 * s, -37 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6 * s, -37 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {

  ctx.save();
  ctx.translate(pos.x, pos.y + lift);
  if (!front) ctx.scale(dir, 1);
  ctx.lineCap = 'round';
  // Kaki (pose lari): dua garis dari pinggul ke sepatu.
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(0, -26 * s);
  ctx.lineTo(6 * s + swing, -1 * s);
  ctx.moveTo(0, -26 * s);
  ctx.lineTo(-6 * s - swing, -1 * s);
  ctx.stroke();
  // Sepatu.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(7 * s + swing, -1 * s, 5 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(-7 * s - swing, -1 * s, 5 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Celana.
  ctx.fillStyle = shorts;
  ctx.fillRect(-7 * s, -31 * s, 14 * s, 7 * s);
  // Badan (kaos).
  ctx.fillStyle = shirt;
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 1.5;
  roundRect(ctx, -8 * s, -48 * s, 16 * s, 19 * s, 3 * s);
  ctx.fill();
  ctx.stroke();
  // Nomor dada — digambar TANPA cermin. Akar cacat "01": saat pemain
  // menghadap kiri, konteks sudah di-scale(dir,1) = scale(-1,1), sehingga
  // fillText ikut tercermin dan "10" terbaca "01" (Budi menghadap kanan
  // sehingga benar, Eko menghadap kiri sehingga terbalik). Counter-scale
  // di sini menetralkan cermin (dir*dir = 1); saat front, dir = 1 jadi
  // no-op. Posisi tidak berubah karena textAlign center di x = 0.
  ctx.save();
  ctx.scale(dir, 1);
  ctx.fillStyle = isGk ? '#1f2937' : p.team.trim;
  ctx.font = `bold ${Math.max(9, 11 * s)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, -38.5 * s);
  ctx.restore();
  // Lengan.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = 4.5 * s;
  if (p.celebrate) {
    // Selebrasi: kedua tangan ke atas.
    ctx.beginPath();
    ctx.moveTo(-7 * s, -46 * s);
    ctx.lineTo(-13 * s, -62 * s);
    ctx.moveTo(7 * s, -46 * s);
    ctx.lineTo(13 * s, -62 * s);
    ctx.stroke();
  } else if (front) {
    ctx.beginPath();
    ctx.moveTo(-7 * s, -46 * s);
    ctx.lineTo(-12 * s, -32 * s);
    ctx.moveTo(7 * s, -46 * s);
    ctx.lineTo(12 * s, -32 * s);
    ctx.stroke();
  } else {
    const armSwing = moving ? Math.sin(ph + Math.PI) * 4 * s : 0;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -46 * s);
    ctx.lineTo(-11 * s, -33 * s + armSwing);
    ctx.moveTo(6 * s, -46 * s);
    ctx.lineTo(11 * s, -33 * s - armSwing);
    ctx.stroke();
  }
  // Kepala + rambut.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(1.5 * s, -54 * s, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(1.5 * s, -55.5 * s, 6.5 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  } // akhir figur berdiri; kiper berlutut digambar di cabang if di atas

  // Nama pemain DI ATAS KEPALA (v3, koreksi Hadi 8 Des 08:08 WIB — gaya
  // PS/EA FC): putih tebal + outline gelap; nama lawan sedikit lebih redup.
  // Digambar sesudah figur, di ruang layar (di luar save/restore translate).
  // figH: kiper berlutut tingginya ~44s (bukan 62s) — nama harus ikut turun,
  // kalau pakai H nama melayang ~18s di atas kepala.
  const figH = p.lying ? 44 * s : H;
  const nameY = pos.y - figH - 6 * s;
  ctx.font = `bold ${Math.max(10, 12 * s)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.78)';
  ctx.strokeText(p.name.toUpperCase(), pos.x, nameY);
  ctx.fillStyle = p.team === TEAM_HOME ? '#ffffff' : 'rgba(226,232,240,0.85)';
  ctx.fillText(p.name.toUpperCase(), pos.x, nameY);

  // Bar STAMINA (RONDE 3): tipis DI BAWAH nama, di atas kepala — hijau
  // (>50), kuning (25-50), merah (<25). Bar kosong sebagian = pemain baru
  // sprint; terbaca juri tanpa perlu penjelasan.
  const st = Math.max(0, Math.min(100, p.stamina ?? 100)) / 100;
  const barW = 34 * s;
  const barH = Math.max(3, 4 * s);
  const barX = pos.x - barW / 2;
  const barY = nameY + 2 * s;
  ctx.fillStyle = 'rgba(0,0,0,0.60)';
  roundRect(ctx, barX - 1, barY - 1, barW + 2, barH + 2, 2);
  ctx.fill();
  ctx.fillStyle = st > 0.5 ? '#4ade80' : st >= 0.25 ? '#facc15' : '#f87171';
  if (st > 0.02) {
    roundRect(ctx, barX, barY, Math.max(2, barW * st), barH, 2);
    ctx.fill();
  }

  // Penanda pemain yang dikendalikan: cincin emas + panah DI ATAS NAMA
  // (seperti indikator pemain aktif di FC25).
  if (p.controlled) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 2, 17 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    const bobY = Math.sin(t * 5) * 2;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y - H - 24 * s + bobY);
    ctx.lineTo(pos.x - 6 * s, pos.y - H - 34 * s + bobY);
    ctx.lineTo(pos.x + 6 * s, pos.y - H - 34 * s + bobY);
    ctx.closePath();
    ctx.fill();
  }
}

// ---- Bola ------------------------------------------------------------------
function drawBall(ctx, b) {
  const pos = project(b.x, b.y);
  const s = pos.s;
  const lift = (b.z || 0) * s * 1.1;
  const r = Math.max(7, BALL.radius * s);
  for (let i = 0; i < b.trail.length; i++) {
    const tp = project(b.trail[i].x, b.trail[i].y);
    ctx.fillStyle = `rgba(255,255,255,${0.10 + (i / b.trail.length) * 0.22})`;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, r * (0.5 + (i / b.trail.length) * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(pos.x, pos.y + 2, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = pos.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pos.x, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(pos.x, by, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pos.x - r * 0.55, by - r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.arc(pos.x + r * 0.55, by - r * 0.45, r * 0.16, 0, Math.PI * 2);
  ctx.arc(pos.x - r * 0.5, by + r * 0.5, r * 0.16, 0, Math.PI * 2);
  ctx.arc(pos.x + r * 0.5, by + r * 0.5, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

// ---- HUD gaya siaran TV -----------------------------------------------------
function drawScoreBug(ctx, state) {
  const x = 16;
  const y = 14;
  const w = 252;
  const h = 36;
  const { user, opp, userScore, oppScore } = userScorePair(state);
  ctx.fillStyle = 'rgba(10,14,22,0.88)';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.fillStyle = user.colour;
  roundRect(ctx, x + 4, y + 5, 46, h - 10, 4);
  ctx.fill();
  ctx.fillStyle = opp.colour;
  roundRect(ctx, x + w - 96, y + 5, 46, h - 10, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(user.short, x + 27, y + h / 2 + 0.5);
  ctx.fillText(opp.short, x + w - 73, y + h / 2 + 0.5);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(`${userScore} - ${oppScore}`, x + 108, y + h / 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(fmtClock(state.clock), x + w - 42, y + h / 2);
}

function drawNameplate(ctx, state) {
  const p = state.controlled;
  if (!p || state.goalBanner > 0) return; // jangan menumpuk banner gol
  const x = 16;
  const y = 606;
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, x, y, 168, 28, 5);
  ctx.fill();
  ctx.fillStyle = p.team.colour;
  ctx.fillRect(x, y, 5, 28);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // Nameplate: NAMA saja, tanpa nomor (koreksi Hadi 8 Des 08:08 WIB).
  // Nomor hanya ada di baju pemain.
  ctx.fillText(p.name.toUpperCase(), x + 14, y + 15);
}

function drawHud(ctx, state) {
  if (state.staged) return;
  const p = state.controlled;
  if (!p) return;
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, FIELD.width - 474, FIELD.height - 34, 450, 26, 6);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.font = `13px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD gerak · X operan · Spasi tembak · P jeda', FIELD.width - 24, FIELD.height - 21);
}

function drawGoalBanner(ctx, state) {
  if (state.goalBanner <= 0 || !state.goalTeam) return;
  const a = Math.min(1, state.goalBanner);
  ctx.save();
  ctx.globalAlpha = a;
  // Lower-third modern: bilah bawah, bukan blok tengah layar.
  const y = 566;
  const x = 150;
  const w = FIELD.width - 300;
  const h = 62;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, 'rgba(10,14,22,0.92)');
  grad.addColorStop(1, 'rgba(30,41,59,0.92)');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(x, y, 8, h);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOOOL!', x + 24, y + h / 2 + 1);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 24px ${FONT}`;
  // Banner gol menyebut NAMA pencetak (v3), bukan cuma nama tim.
  const scorerText = state.goalScorer
    ? `${state.goalScorer.toUpperCase()} mencetak gol!`
    : `${state.goalTeam.name} mencetak gol!`;
  ctx.fillText(scorerText, x + 190, y + h / 2 + 1);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'right';
  const { userScore, oppScore } = userScorePair(state);
  ctx.fillText(`${userScore} - ${oppScore}`, x + w - 24, y + h / 2 + 1);
  ctx.restore();
  // Kilau emas + glow di gawang (REVISI 8 Des 08:28 WIB, ganti confetti):
  // HEMAT — hanya 12 kilau bintang 4-sisi, emas saja, di sekitar mulut
  // gawang yang kebobolan + bola. Tanpa serpihan warna-warni di rumput.
  if (state.goalTeam) {
    const side = state.goalTeam === TEAM_HOME ? 1 : 0;
    const dir = side === 0 ? -1 : 1;
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const bp = project(state.ball.x, state.ball.y);
    const spots = [
      [gx + dir * -10, GOAL.mouthTop - 30, 10],
      [gx + dir * 8, GOAL.mouthTop + 10, 7],
      [gx + dir * -60, GOAL.mouthTop + 40, 8],
      [gx + dir * -30, GOAL.mouthBottom - 40, 10],
      [gx + dir * 8, GOAL.mouthBottom - 10, 7],
      [gx + dir * -10, GOAL.mouthBottom + 30, 10],
      [gx + dir * -90, PITCH.y + PITCH.h / 2 - 60, 8],
      [gx + dir * -90, PITCH.y + PITCH.h / 2 + 60, 8],
      [gx + dir * -45, GOAL.mouthTop + 70, 7],
      [gx + dir * -45, GOAL.mouthBottom - 70, 7],
    ];
    for (const [wx, wy, r] of spots) {
      const p = project(wx, wy);
      drawSparkle(ctx, p.x, p.y, r * p.s);
    }
    drawSparkle(ctx, bp.x - 22, bp.y - 18, 9 * bp.s);
    drawSparkle(ctx, bp.x + 20, bp.y + 16, 7 * bp.s);
  }
}

// Bintang 4-sisi emas + glow lembut (satu kilau perayaan gol).
function drawSparkle(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2);
  g.addColorStop(0, 'rgba(251,191,36,0.35)');
  g.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.moveTo(x, y - r * 0.35);
  ctx.quadraticCurveTo(x, y, x + r * 0.35, y);
  ctx.quadraticCurveTo(x, y, x, y + r * 0.35);
  ctx.quadraticCurveTo(x, y, x - r * 0.35, y);
  ctx.quadraticCurveTo(x, y, x, y - r * 0.35);
  ctx.fill();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 76px ${FONT}`;
  ctx.fillText('KAMPUNG DERBY', FIELD.width / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `28px ${FONT}`;
  ctx.fillText('Harimau FC  vs  Elang FC  —  sepak bola 5 lawan 5', FIELD.width / 2, 262);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('WASD / panah untuk bergerak  ·  X untuk operan  ·  Spasi / Z untuk tembak', FIELD.width / 2, 330);
  ctx.fillText('P untuk jeda  ·  M untuk bisu', FIELD.width / 2, 360);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Tekan Enter untuk pilih tim', FIELD.width / 2, 420);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Pertandingan 2 menit. Menangkan derby kampung ini.', FIELD.width / 2, 462);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Rekor kemenangan terbesar: ${state.best} gol`, FIELD.width / 2, 500);
  }
}

// ---- Layar pilih tim (ala game PS) ----------------------------------------
// Dua kartu tim bersebelahan; yang dipilih ber-border emas + lencana
// "TIM KAMU". Tanpa formasi di layar ini (formasi di layar berikutnya).
function drawTeamSelect(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 54px ${FONT}`;
  ctx.fillText('PILIH TIM', FIELD.width / 2, 82);
  // Subjudul di atas latar gelap (tanpa ini teks menabrak spanduk tribun).
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, FIELD.width / 2 - 250, 94, 500, 32, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Pilih tim yang kamu kendalikan di derby ini', FIELD.width / 2, 114);
  const teams = [TEAM_HOME, TEAM_AWAY];
  const roles = { 1: 'KIPER', 2: 'BEK', 3: 'BEK', 9: 'PENYERANG', 10: 'PENYERANG' };
  teams.forEach((team, i) => {
    const c = SELECT_LAYOUT.teamCards[i];
    const selected = state.selectTeam === i;
    ctx.fillStyle = selected ? 'rgba(20,26,40,0.96)' : 'rgba(10,14,22,0.88)';
    roundRect(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.fill();
    ctx.lineWidth = selected ? 5 : 2;
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    // Pita warna tim + nama.
    ctx.fillStyle = team.colour;
    roundRect(ctx, c.x, c.y, c.w, 70, 12);
    ctx.fill();
    ctx.fillRect(c.x, c.y + 58, c.w, 12);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${team.name} FC`, c.x + c.w / 2, c.y + 36);
    // Lencana TIM KAMU pada kartu terpilih.
    if (selected) {
      ctx.fillStyle = PALETTE.gold;
      roundRect(ctx, c.x + c.w - 168, c.y + 82, 152, 32, 16);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.font = `bold 17px ${FONT}`;
      ctx.fillText('★ TIM KAMU', c.x + c.w - 92, c.y + 99);
    }
    // Daftar 5 pemain: nomor + nama + peran. Baris mulai y+128, jarak 36 —
    // baris ke-5 (lencana 30px) harus muat di dalam kartu (bawah 440).
    const names = NAMES[team.key];
    ctx.textAlign = 'left';
    [1, 2, 3, 9, 10].forEach((num, ri) => {
      const ry = c.y + 128 + ri * 36;
      ctx.fillStyle = team.colour;
      roundRect(ctx, c.x + 28, ry - 15, 34, 30, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 19px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(num), c.x + 45, ry + 1);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 21px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(names[num].toUpperCase(), c.x + 78, ry + 1);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `16px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(roles[num], c.x + c.w - 28, ry + 1);
    });
  });
  // Tombol LANJUT + petunjuk kontrol.
  const nb = SELECT_LAYOUT.nextBtn;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, nb.x, nb.y, nb.w, nb.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANJUT ▸', nb.x + nb.w / 2, nb.y + nb.h / 2 + 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('← → pilih tim  •  Enter / klik LANJUT untuk lanjut', FIELD.width / 2, 652);
}

// ---- Layar formasi + susunan pemain ---------------------------------------
// Kiri: diagram lapangan susunan formasi terpilih (5 pemain tim pilihan,
// nomor di titik + nama di bawah). Kanan: 4 pilihan formasi.
function drawFormationSelect(ctx, state) {
  const team = state.userTeam ?? TEAM_HOME;
  const form = FORMATIONS[state.selectFormation] ?? FORMATIONS[0];
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText('FORMASI & PEMAIN', FIELD.width / 2, 66);
  // Subjudul putih di atas latar gelap (merah tim menabrak spanduk merah).
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, FIELD.width / 2 - 260, 78, 520, 32, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`${team.name} FC  —  susunan pemain & formasi`, FIELD.width / 2, 100);
  // Panel diagram kiri.
  ctx.fillStyle = 'rgba(10,14,22,0.88)';
  roundRect(ctx, 60, 130, 560, 400, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`SUSUNAN — ${form.name}`, 340, 162);
  // Mini-lapangan.
  const mx = 90, my = 182, mw = 500, mh = 280;
  ctx.fillStyle = '#2f8340';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#3a8f47';
  for (let i = 0; i < 5; i++) ctx.fillRect(mx + (i * mw) / 5, my, mw / 10, mh);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx + mw / 2, my);
  ctx.lineTo(mx + mw / 2, my + mh);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + mw / 2, my + mh / 2, 42, 0, Math.PI * 2);
  ctx.stroke();
  // Titik pemain: posisi formasi (kanonis serang ke kanan — bentuknya sama
  // untuk kedua tim, hanya arah serang di lapangan yang berlawanan)
  // dipetakan ke mini-lapangan; nomor di dalam titik, nama di bawah titik.
  const names = NAMES[team.key];
  const spots = formationSpots(TEAM_HOME, form.id);
  for (const s of spots) {
    const dx = mx + ((s.x - PITCH.x) / PITCH.w) * mw;
    const dy = my + ((s.y - PITCH.y) / PITCH.h) * mh;
    const isGk = s.role === 'GK';
    ctx.fillStyle = isGk ? '#facc15' : team.colour;
    ctx.beginPath();
    ctx.arc(dx, dy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = isGk ? '#1f2937' : '#ffffff';
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.num), dx, dy + 1);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 13px ${FONT}`;
    // Nama dijepit di dalam mini-lapangan (kiper di tepi kiri meluber).
    const nameX = Math.max(mx + 32, Math.min(mx + mw - 32, dx));
    // Halo gelap supaya nama tetap terbaca bila menabrak garis lapangan
    // (mis. lingkaran tengah memotong nama AGUS di formasi 2-2).
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(names[s.num].toUpperCase(), nameX, dy + 30);
    ctx.fillText(names[s.num].toUpperCase(), nameX, dy + 30);
  }
  // Kartu pilihan formasi (kanan).
  FORMATIONS.forEach((f, i) => {
    const c = SELECT_LAYOUT.formationCards[i];
    const selected = state.selectFormation === i;
    ctx.fillStyle = selected ? 'rgba(20,26,40,0.96)' : 'rgba(10,14,22,0.88)';
    roundRect(ctx, c.x, c.y, c.w, c.h, 10);
    ctx.fill();
    ctx.lineWidth = selected ? 4 : 2;
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    ctx.fillStyle = selected ? PALETTE.gold : PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.name, c.x + 22, c.y + 32);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    // Hanya desc (tanpa awalan style — teks kepanjangan tertutup lencana).
    ctx.fillText(f.desc, c.x + 22, c.y + 66);
    if (selected) {
      ctx.fillStyle = PALETTE.gold;
      roundRect(ctx, c.x + c.w - 128, c.y + 30, 108, 32, 16);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.font = `bold 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('✓ DIPAKAI', c.x + c.w - 74, c.y + 47);
    }
  });
  // Tombol MULAI + petunjuk kontrol.
  const sb = SELECT_LAYOUT.startBtn;
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, sb.x, sb.y, sb.w, sb.h, 10);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MULAI ▶', sb.x + sb.w / 2, sb.y + sb.h / 2 + 1);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText('↑ ↓ pilih formasi  •  Enter / klik MULAI untuk kick-off', FIELD.width / 2, 652);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,12,20,0.66)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('JEDA', FIELD.width / 2, 340);
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Tekan P untuk lanjut', FIELD.width / 2, 384);
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function formatElapsed(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function manOfTheMatch(state) {
  // Pencetak gol terbanyak; seri -> pencetak pertama di daftar.
  const counts = new Map();
  for (const name of state.scorers || []) counts.set(name, (counts.get(name) || 0) + 1);
  if (counts.size === 0) return null;
  let best = null;
  let bestGoals = -1;
  for (const [name, goals] of counts) {
    if (goals > bestGoals) { bestGoals = goals; best = name; }
  }
  const player = state.players.find((p) => p.name === best);
  return { name: best, goals: bestGoals, num: player ? player.num : null, team: player ? player.team : null };
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  const { user, opp, userScore, oppScore } = userScorePair(state);
  const hs = state.statsTeam.home;
  const as = state.statsTeam.away;
  const userStats = user === TEAM_HOME ? hs : as;
  const oppStats = user === TEAM_HOME ? as : hs;
  // LAYOUT DIAGONAL ala siaran PS (8 Des 2026): trapesium warna tim
  // (kiri = tim user, kanan = lawan) bertemu di garis miring tengah.
  ctx.fillStyle = hexA(user.colour, 0.2);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(800, 0); ctx.lineTo(500, FIELD.height); ctx.lineTo(0, FIELD.height);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = hexA(opp.colour, 0.2);
  ctx.beginPath();
  ctx.moveTo(800, 0); ctx.lineTo(FIELD.width, 0); ctx.lineTo(FIELD.width, FIELD.height); ctx.lineTo(500, FIELD.height);
  ctx.closePath(); ctx.fill();
  // VIGNETTE: gradient gelap di pinggir, fokus ke tengah.
  const vig = ctx.createRadialGradient(640, 360, 220, 640, 360, 720);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `italic bold 62px ${FONT}`;
  ctx.fillText('FULL TIME', FIELD.width / 2, 112);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`${user.name}  ${userScore} - ${oppScore}  ${opp.name}`, FIELD.width / 2, 176);
  const winner = userScore > oppScore ? user : oppScore > userScore ? opp : null;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = winner ? winner.colour : PALETTE.muted;
  ctx.fillText(winner ? `${winner.name} MENANG!` : 'HASIL IMBANG!', FIELD.width / 2, 218);
  // Tabel statistik KEDUA TIM (bukan total gabungan): kolom tim yang dipilih
  // di kiri, lawan di kanan — kedua tim kebaca jelas. Tabel pindah ke kiri
  // supaya sepertiga kanan muat kartu Man of the Match.
  ctx.fillStyle = 'rgba(10,14,22,0.96)';
  roundRect(ctx, 90, 244, 550, 224, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillStyle = PALETTE.gold;
  // Judul tabel rata kiri (tengah bertabrakan dengan kolom HAR).
  ctx.textAlign = 'left';
  ctx.fillText('STATISTIK', 122, 276);
  ctx.textAlign = 'center';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillStyle = user.colour;
  ctx.fillText(user.short, 480, 276);
  ctx.fillStyle = opp.colour;
  ctx.fillText(opp.short, 580, 276);
  // Penguasaan bola (8 Des 2026): persentase waktu tiap tim menguasai
  // bola selama match; keduanya selalu berjumlah 100%.
  const possTotal = (userStats.possession || 0) + (oppStats.possession || 0);
  const userPoss = possTotal > 0 ? Math.round((100 * (userStats.possession || 0)) / possTotal) : 50;
  const oppPoss = 100 - userPoss;
  const split = (a, b) => (a + b > 0 ? a / (a + b) : 0.5);
  const rows = [
    ['Gol', userStats.goals, oppStats.goals, split(userStats.goals, oppStats.goals)],
    ['Tembakan', userStats.shots, oppStats.shots, split(userStats.shots, oppStats.shots)],
    ['Operan', userStats.passes, oppStats.passes, split(userStats.passes, oppStats.passes)],
    ['Tekel', userStats.tackles, oppStats.tackles, split(userStats.tackles, oppStats.tackles)],
    ['Penguasaan Bola', `${userPoss}%`, `${oppPoss}%`, userPoss / 100],
  ];
  ctx.font = `19px ${FONT}`;
  rows.forEach(([label, u, o, frac], i) => {
    const y = 306 + i * 34;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.fillText(label, 122, y);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(String(u), 480, y);
    ctx.fillText(String(o), 580, y);
    // STATS BAR dua warna di bawah angka: kiri = tim user, kanan = lawan,
    // titik temu = persentase — dominasi kelihatan sekilas.
    const barX = 122;
    const barW = 486;
    const barY = y + 9;
    ctx.fillStyle = user.colour;
    ctx.fillRect(barX, barY, barW * frac, 6);
    ctx.fillStyle = opp.colour;
    ctx.fillRect(barX + barW * frac, barY, barW * (1 - frac), 6);
  });
  // MAN OF THE MATCH: kartu spotlight kaca di sepertiga kanan layar.
  // Kaca GELAP (bukan putih tipis): pemain di lapangan belakang tidak
  // boleh menembus dan menumpuk dengan nama MOTM.
  const motm = manOfTheMatch(state);
  ctx.fillStyle = 'rgba(10,14,22,0.96)';
  roundRect(ctx, 680, 244, 510, 224, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(680, 244, 510, 4);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('★ MAN OF THE MATCH', 935, 282);
  if (motm && motm.team) {
    ctx.beginPath();
    ctx.arc(935, 348, 38, 0, Math.PI * 2);
    ctx.fillStyle = motm.team.colour;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText(String(motm.num), 935, 362);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 38px ${FONT}`;
    ctx.fillText(motm.name, 935, 425);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText(`${motm.goals} GOL • ${motm.team.name} FC`, 935, 452);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('Tidak ada pencetak gol', 935, 360);
  }
  // GOAL TIMELINE: garis horizontal dengan ikon bola di menit gol.
  const tlY = 540;
  const tlX0 = 150;
  const tlX1 = 1130;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tlX0, tlY);
  ctx.lineTo(tlX1, tlY);
  ctx.stroke();
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.fillText('0:00', tlX0, tlY + 26);
  ctx.textAlign = 'right';
  ctx.fillText('2:00', tlX1, tlY + 26);
  ctx.textAlign = 'center';
  const goalEvents = (state.goalEvents || []).slice().sort((a, b) => a.elapsed - b.elapsed);
  for (const ev of goalEvents) {
    const x = tlX0 + (Math.max(0, Math.min(MATCH_SECONDS, ev.elapsed)) / MATCH_SECONDS) * (tlX1 - tlX0);
    ctx.beginPath();
    ctx.arc(x, tlY, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = ev.team ? ev.team.colour : PALETTE.text;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, tlY, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(formatElapsed(ev.elapsed), x, tlY - 14);
    ctx.fillStyle = ev.team ? ev.team.colour : PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText(ev.name, x, tlY + 26);
  }
  ctx.textAlign = 'center';
  if (state.scorers && state.scorers.length > 0) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    const uniqueScorers = [...new Set(state.scorers)];
    ctx.fillText(`Pencetak gol: ${uniqueScorers.join(', ')}`, FIELD.width / 2, 612);
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Tekan Enter untuk main lagi', FIELD.width / 2, 652);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, t) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawSkyAndStands(ctx, state, t);
    drawPitch(ctx);
    drawGoalBack(ctx, 0);
    drawGoalBack(ctx, 1);
    const items = [...state.players.map((p) => ({ y: p.y, kind: 'p', p })), { y: state.ball.y, kind: 'b' }];
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.kind === 'p') drawPlayer(ctx, it.p, t);
      else drawBall(ctx, state.ball);
    }
    drawGoalFront(ctx, 0);
    drawGoalFront(ctx, 1);
    drawScoreBug(ctx, state);
    if (state.screen === SCREEN_PLAY) {
      drawNameplate(ctx, state);
      drawHud(ctx, state);
    }
    drawGoalBanner(ctx, state);
    if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
    else if (state.screen === SCREEN_SELECT_TEAM) drawTeamSelect(ctx, state);
    else if (state.screen === SCREEN_SELECT_FORMATION) drawFormationSelect(ctx, state);
    else if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (state.screen === SCREEN_OVER) drawOver(ctx, state);
  }
  return { draw };
}
