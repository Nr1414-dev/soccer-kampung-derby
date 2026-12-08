// Broadcast render: kamera TV gaya FC25 — lapangan dilihat dari samping agak
// tinggi (oblique ~30 derajat), bukan top-down datar. Dunia simulasi tetap
// top-down (world.js tidak berubah); file ini hanya memproyeksikan koordinat
// dunia ke layar: garis jauh lebih pendek + lebih tinggi, garis dekat lebih
// panjang + lebih rendah, pemain digambar sebagai figur utuh dengan skala
// menurut kedalaman. Canvas 2D, 1280x720.
import { BALL, FIELD, FORMATIONS, GOAL, MATCH_SECONDS, MENTALITIES, NAMES, PITCH, PLAYER, PRESSINGS, SQUADS, TEAM_AWAY, TEAM_HOME } from './config.js';
import { FONT, PALETTE } from './config.js';
import { formationSpots, teamStrength } from './world.js';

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
};

// Skor dengan tim yang dipilih pemain di kiri (ikut urutan tim pilihan).
function userScorePair(state) {
  const user = state.userTeam ?? TEAM_HOME;
  const opp = user === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
  const userScore = user === TEAM_HOME ? state.score.home : state.score.away;
  const oppScore = user === TEAM_HOME ? state.score.away : state.score.home;
  return { user, opp, userScore, oppScore };
}

// ---- Proyeksi top-down datar (RESKIN 8 Des 2026, referensi Hadi) --------
// Referensi Hadi (ref-2): lapangan top-down datar, BUKAN broadcast oblique.
// Dunia simulasi tetap top-down (world.js tidak berubah); proyeksi ini
// memetakan dunia ke layar dengan trapesium ringan: tepi atas lebih
// sempit (x 170..1110, y 215), tepi bawah penuh (x 70..1210, y 700).
// Skala pemain hampir seragam (0.92 jauh — 1.04 dekat), seperti referensi.
const PITCH_TOP_Y = 215;
const PITCH_BOT_Y = 700;
const TOP_HALF = 470;
const BOT_HALF = 570;

function project(wx, wy) {
  const t = Math.max(0, Math.min(1, (wy - PITCH.y) / PITCH.h));
  const y = PITCH_TOP_Y + (PITCH_BOT_Y - PITCH_TOP_Y) * t;
  const half = TOP_HALF + (BOT_HALF - TOP_HALF) * t;
  const x = 640 + (wx - 640) * (half / (PITCH.w / 2));
  const s = 0.92 + 0.12 * t;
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

// ---- Langit malam, lampu sorot, tribun, papan iklan (RESKIN referensi) ---
const CROWD_COLS = ['#f4f4f5', '#fbbf24', '#60a5fa', '#f472b6', '#a78bfa', '#34d399', '#f87171', '#e7e5e4'];

// Bintang deterministik di langit (bukan acak tiap frame).
const STARS = [];
{
  let seed = 987654;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let i = 0; i < 46; i++) STARS.push({ x: 20 + rnd() * 1240, y: 6 + rnd() * 58, r: 0.8 + rnd() * 1.1 });
}

// Sorotan cahaya lampu sorot: trapesium putih transparan dari menara ke
// lapangan. Digambar SETELAH lapangan (di createRenderer), sebelum pemain.
function drawLightBeams(ctx) {
  ctx.fillStyle = 'rgba(255,250,220,0.07)';
  for (const lx of [110, 1170]) {
    const dir = lx < 640 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(lx - 14, 60);
    ctx.lineTo(lx + 14, 60);
    ctx.lineTo(lx + dir * 190, 330);
    ctx.lineTo(lx - dir * 60, 330);
    ctx.closePath();
    ctx.fill();
  }
}

function drawSkyAndStands(ctx, state, t) {
  // Langit malam gelap + bintang + bulan sabit.
  const sky = ctx.createLinearGradient(0, 0, 0, 76);
  sky.addColorStop(0, '#070b1d');
  sky.addColorStop(1, '#101838');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, 76);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const st of STARS) {
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bulan sabit (di kanan atas — tengah atas dipakai scoreboard).
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(1010, 32, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d1330';
  ctx.beginPath();
  ctx.arc(1018, 27, 15, 0, Math.PI * 2);
  ctx.fill();
  // Dua menara lampu sorot di pojok (x 110 dan 1170).
  for (const lx of [110, 1170]) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx - 3, 58, 6, 20);
    ctx.fillStyle = '#334155';
    roundRect(ctx, lx - 52, 12, 104, 36, 6);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.beginPath();
        ctx.arc(lx - 36 + c * 24, 22 + r * 16, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Tribun: dasar gelap + kerumunan penonton berupa titik warna-warni.
  ctx.fillStyle = '#1c2138';
  ctx.fillRect(0, 76, FIELD.width, 108);
  // Pita bendera segitiga kecil di atas tribun.
  for (let x = 0; x < FIELD.width; x += 22) {
    ctx.fillStyle = CROWD_COLS[Math.floor(x / 22) % CROWD_COLS.length];
    ctx.beginPath();
    ctx.moveTo(x, 78);
    ctx.lineTo(x + 11, 78);
    ctx.lineTo(x + 5.5, 88);
    ctx.closePath();
    ctx.fill();
  }
  for (let row = 0; row < 8; row++) {
    const y = 94 + row * 11;
    for (let x = 8; x < FIELD.width - 8; x += 11) {
      const i = Math.floor(x / 11) + row * 131;
      // REAKSI TRIBUN saat gol: seksi di belakang gawang yang kebobolan
      // bersorak — titik lebih terang + terangkat. Kickoff (crowd 0.3)
      // dan full-time tidak kena.
      const cheering = state.crowd >= 0.9 && !!state.goalTeam
        && (state.goalTeam === TEAM_HOME ? x > 940 : x < 340);
      const lift = cheering ? 6 : 0;
      ctx.fillStyle = cheering ? (i % 3 === 0 ? '#fef9c3' : '#ffffff') : CROWD_COLS[i % CROWD_COLS.length];
      ctx.beginPath();
      ctx.arc(x, y - lift, cheering ? 3.8 : 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Bendera kecil HAR / ELA di tribun.
  ctx.fillStyle = '#e5484d';
  ctx.fillRect(470, 100, 56, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HAR', 498, 113);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(754, 100, 56, 24);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ELA', 782, 113);
  // Papan iklan sponsor kampung (5 papan warna, seperti referensi).
  drawAdBoards(ctx, 186, 28);
}

// Papan iklan sponsor kampung — 5 papan warna seperti referensi Hadi.
const ADS = [
  { text: 'WARUNG KOPI MBAH SLAMET', bg: '#fef3c7', fg: '#1f2937' },
  { text: 'TOKO KELONTONG BU RT', bg: '#16a34a', fg: '#ffffff' },
  { text: 'KAMPUNG DERBY', bg: '#facc15', fg: '#1f2937' },
  { text: 'BENGKEL MOTOR JAYA', bg: '#dc2626', fg: '#ffffff' },
  { text: 'ES CAMPUR PAK RW', bg: '#2563eb', fg: '#ffffff' },
];

function drawAdBoards(ctx, y0, h) {
  const w = FIELD.width / ADS.length;
  ADS.forEach((ad, i) => {
    ctx.fillStyle = ad.bg;
    ctx.fillRect(i * w + 1, y0, w - 2, h);
    ctx.fillStyle = ad.fg;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ad.text, i * w + w / 2, y0 + h / 2 + 0.5);
  });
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
  // RESKIN: area di luar lapangan hijau gelap (bukan hitam) sampai tepi
  // frame bawah; rumput menyentuh tepi kiri-kanan dan bawah.
  ctx.fillStyle = PALETTE.surround;
  ctx.fillRect(0, PITCH_TOP_Y, FIELD.width, FIELD.height - PITCH_TOP_Y);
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
  // RESKIN: vignette lama dihapus — sorotan lampu sorot (drawLightBeams)
  // yang memberi suasana malam, digambar sesudah lapangan.
}

// ---- Gawang (VERSI PERTAMA c3ce12b — dikembalikan 8 Des 2026) --------
function goalPosts(side) {
  const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
  const top = project(gx, GOAL.mouthTop);
  const bot = project(gx, GOAL.mouthBottom);
  return { top, bot, gx };
}

// Gawang VERSI PERTAMA (dikembalikan 8 Des 2026, dari commit c3ce12b —
// entri Ronde 2 yang sudah disetujui Hadi). Jaring: kotak kecil yang
// menjorok keluar lapangan; tiang + mistar putih di depan. BUKAN
// trapesium melebar + mesh X (08b39e0, dinilai Hadi "makin ngawur").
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
  // Celana PENDEK gelap sewarna tim (referensi): Harimau merah gelap,
  // Elang biru gelap, kiper biru gelap — BUKAN putih seperti sebelumnya.
  const shorts = isGk ? '#1f2937' : p.team.dark;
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
    // Paha pendek: dari pinggul ke lutut (hampir vertikal) — WARNA KULIT
    // seperti referensi (sebelumnya gelap).
    ctx.strokeStyle = skin;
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
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-6 * s, -3.5 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.arc(6 * s, -3.5 * s, 3.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Celana di pinggul.
    ctx.fillStyle = shorts;
    ctx.fillRect(-8 * s, -15 * s, 16 * s, 6 * s);
    // Badan (kaos) + outline gelap tipis — LEBIH PENDEK: -31s..-14s,
    // LEBIH LEBAR seperti referensi (19s).
    ctx.fillStyle = shirt;
    ctx.strokeStyle = shirtDark;
    ctx.lineWidth = 1.5;
    roundRect(ctx, -9.5 * s, -31 * s, 19 * s, 17 * s, 3 * s);
    ctx.fill();
    ctx.stroke();
    // Nomor — tanpa cermin (counter-scale), tegak menghadap kamera.
    ctx.save();
    ctx.scale(goalDir, 1);
    ctx.fillStyle = isGk ? '#1f2937' : p.team.trim;
    ctx.font = `bold ${Math.max(9, 12 * s)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), 0, -22.5 * s);
    ctx.restore();
    // Lengan tertekuk ke atas, tangan ke muka — WARNA KULIT (referensi).
    ctx.strokeStyle = skin;
    ctx.lineWidth = 4.5 * s;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -29 * s);
    ctx.lineTo(-12 * s, -34 * s);
    ctx.lineTo(-5 * s, -39 * s);
    ctx.moveTo(8 * s, -29 * s);
    ctx.lineTo(12 * s, -34 * s);
    ctx.lineTo(5 * s, -39 * s);
    ctx.stroke();
    // Kepala BESAR + rambut seperti referensi — pusat -37s (bukan -54s).
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(1.5 * s, -37 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.arc(1.5 * s, -38.5 * s, 8 * s, Math.PI, Math.PI * 2);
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
  // Kaki TELANJANG warna kulit (referensi) — dua garis tebal dari
  // pinggul ke sepatu, sedikit mengangkang (bukan celana gelap panjang).
  ctx.strokeStyle = skin;
  ctx.lineWidth = 5.5 * s;
  ctx.beginPath();
  ctx.moveTo(0, -26 * s);
  ctx.lineTo(6 * s + swing, -1 * s);
  ctx.moveTo(0, -26 * s);
  ctx.lineTo(-6 * s - swing, -1 * s);
  ctx.stroke();
  // Sepatu putih BULAT (referensi).
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(7 * s + swing, -2 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.arc(-7 * s - swing, -2 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
  // Celana pendek gelap sewarna tim.
  ctx.fillStyle = shorts;
  ctx.fillRect(-8 * s, -31 * s, 16 * s, 7 * s);
  // Badan (kaos) — LEBIH LEBAR seperti referensi (19s, bukan 16s).
  ctx.fillStyle = shirt;
  ctx.strokeStyle = shirtDark;
  ctx.lineWidth = 1.5;
  roundRect(ctx, -9.5 * s, -48 * s, 19 * s, 19 * s, 3 * s);
  ctx.fill();
  ctx.stroke();
  // Pola kit referensi (di-clip ke bentuk baju):
  // Harimau = dua garis vertikal gelap mengapit nomor;
  // Elang = pita putih horizontal di dada atas; kiper = polos.
  ctx.save();
  roundRect(ctx, -9.5 * s, -48 * s, 19 * s, 19 * s, 3 * s);
  ctx.clip();
  if (!isGk && p.team === TEAM_HOME) {
    ctx.fillStyle = shirtDark;
    ctx.fillRect(-8 * s, -48 * s, 2.8 * s, 19 * s);
    ctx.fillRect(5.2 * s, -48 * s, 2.8 * s, 19 * s);
  } else if (!isGk) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-9.5 * s, -48 * s, 19 * s, 5 * s);
  }
  ctx.restore();
  // Nomor dada — digambar TANPA cermin. Akar cacat "01": saat pemain
  // menghadap kiri, konteks sudah di-scale(dir,1) = scale(-1,1), sehingga
  // fillText ikut tercermin dan "10" terbaca "01" (Budi menghadap kanan
  // sehingga benar, Eko menghadap kiri sehingga terbalik). Counter-scale
  // di sini menetralkan cermin (dir*dir = 1); saat front, dir = 1 jadi
  // no-op. Posisi tidak berubah karena textAlign center di x = 0.
  ctx.save();
  ctx.scale(dir, 1);
  ctx.fillStyle = isGk ? '#1f2937' : p.team.trim;
  ctx.font = `bold ${Math.max(9, 12 * s)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, -36.5 * s);
  ctx.restore();
  // Lengan WARNA KULIT (referensi) — menjuntai di sisi badan.
  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.5 * s;
  if (p.celebrate) {
    // Selebrasi: kedua tangan ke atas.
    ctx.beginPath();
    ctx.moveTo(-8 * s, -46 * s);
    ctx.lineTo(-14 * s, -62 * s);
    ctx.moveTo(8 * s, -46 * s);
    ctx.lineTo(14 * s, -62 * s);
    ctx.stroke();
  } else if (front) {
    ctx.beginPath();
    ctx.moveTo(-8 * s, -46 * s);
    ctx.lineTo(-13 * s, -31 * s);
    ctx.moveTo(8 * s, -46 * s);
    ctx.lineTo(13 * s, -31 * s);
    ctx.stroke();
  } else {
    const armSwing = moving ? Math.sin(ph + Math.PI) * 4 * s : 0;
    ctx.beginPath();
    ctx.moveTo(-8 * s, -46 * s);
    ctx.lineTo(-13 * s, -32 * s + armSwing);
    ctx.moveTo(8 * s, -46 * s);
    ctx.lineTo(13 * s, -32 * s - armSwing);
    ctx.stroke();
  }
  // Kepala BESAR seperti referensi (r 8s ~ 26% tinggi figur) + rambut
  // + DUA MATA hitam (sebelumnya kepala kecil tanpa mata).
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(1.5 * s, -54 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(1.5 * s, -55.5 * s, 8 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(-1.5 * s, -53 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.arc(4.5 * s, -53 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  } // akhir figur berdiri; kiper berlutut digambar di cabang if di atas

}

// ---- Pil nama + bar stamina + penanda pemain ---------------------------
// Dipisah dari drawPlayer dan digambar SESUDAH drawGoalFront (perbaikan
// 8 Des 14:45 WIB): pil nama kiper ("SLAMET"/"RIZKY") sebelumnya tertutup
// tiang gawang karena digambar sebelum gawang depan. Posisi dan rumus
// IDENTIK dengan ekor drawPlayer lama — hanya urutan gambar yang berubah.
function drawNameTag(ctx, p, t) {
  const pos = project(p.x, p.y);
  const s = pos.s;
  const H = 62 * s; // tinggi figur
  // Nama pemain DI ATAS KEPALA dalam PIL GELAP (RESKIN referensi Hadi):
  // pil navy gelap + teks putih; pemain yang dikendalikan pil KUNING +
  // teks gelap (seperti "Agus" di referensi). Digambar sesudah figur.
  // figH: kiper berlutut tingginya ~44s (bukan 62s) — nama harus ikut turun,
  // kalau pakai H nama melayang ~18s di atas kepala.
  const figH = p.lying ? 44 * s : H;
  const nameY = pos.y - figH - 6 * s; // dasar pil
  const pillH = Math.max(19, 20 * s);
  ctx.font = `bold ${Math.max(10, 12 * s)}px ${FONT}`;
  const tw = ctx.measureText(p.name.toUpperCase()).width;
  const pillW = tw + 16;
  ctx.fillStyle = p.controlled ? '#facc15' : 'rgba(10,14,22,0.88)';
  roundRect(ctx, pos.x - pillW / 2, nameY - pillH, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = p.controlled ? '#1f2937' : (p.team === TEAM_HOME ? '#ffffff' : 'rgba(226,232,240,0.92)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(p.name.toUpperCase(), pos.x, nameY - pillH / 2 + 0.5);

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
    ctx.moveTo(pos.x, pos.y - H - 44 * s + bobY);
    ctx.lineTo(pos.x - 6 * s, pos.y - H - 54 * s + bobY);
    ctx.lineTo(pos.x + 6 * s, pos.y - H - 54 * s + bobY);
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
// ---- Scoreboard ATAS TENGAH model pil (RESKIN referensi Hadi) -------------
// Pil merah HARIMAU | skor besar "0 - 0" + "menit X'" kuning di bawahnya |
// pil biru ELANG. Menit = menit berjalan match 2:00 (0-60 dtk = menit 1',
// 60-120 dtk = menit 2'). Urutan tim mengikuti tim yang dipilih pemain.
function matchMinute(state) {
  const elapsed = Math.max(0, MATCH_SECONDS - state.clock);
  return Math.min(2, Math.floor(elapsed / 60) + 1);
}

function drawScoreBug(ctx, state) {
  const { user, opp, userScore, oppScore } = userScorePair(state);
  const pillH = 44;
  const pillY = 12;
  const nameW = 150;
  const scoreW = 130;
  const totalW = nameW * 2 + scoreW;
  const x0 = (FIELD.width - totalW) / 2;
  // Pil nama tim kiri (tim user) + kanan (lawan).
  ctx.fillStyle = user.colour;
  roundRect(ctx, x0, pillY, nameW, pillH, 10);
  ctx.fill();
  ctx.fillStyle = opp.colour;
  roundRect(ctx, x0 + nameW + scoreW, pillY, nameW, pillH, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(user.name, x0 + nameW / 2, pillY + pillH / 2 + 1);
  ctx.fillText(opp.name, x0 + nameW + scoreW + nameW / 2, pillY + pillH / 2 + 1);
  // Skor besar di tengah (di atas latar langit — tanpa panel).
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${userScore} - ${oppScore}`, x0 + nameW + scoreW / 2, pillY + 22);
  // Menit berjalan di bawah skor.
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(`menit ${matchMinute(state)}'`, x0 + nameW + scoreW / 2, pillY + 52);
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

// Confetti titik warna-warni (RESKIN referensi): titik-titik kecil tersebar
// deterministik di area lapangan. Dipakai banner gol + layar full-time.
const CONFETTI_DOTS = [];
{
  let seed = 424242;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const cols = ['#f87171', '#fbbf24', '#ffffff', '#60a5fa', '#34d399'];
  for (let i = 0; i < 90; i++) {
    CONFETTI_DOTS.push({ x: 60 + rnd() * 1160, y: 150 + rnd() * 380, r: 2.5 + rnd() * 3, c: cols[i % cols.length] });
  }
}

function drawConfettiDots(ctx) {
  for (const d of CONFETTI_DOTS) {
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Banner gol ala referensi: teks raksasa "GOOOL!" kuning + outline biru
// gelap di tengah layar + nama pencetak di bawahnya + confetti titik.
function drawGoalBanner(ctx, state) {
  if (state.goalBanner <= 0 || !state.goalTeam) return;
  const a = Math.min(1, state.goalBanner);
  ctx.save();
  ctx.globalAlpha = a;
  drawConfettiDots(ctx);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 170px ${FONT}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = '#1e2a5a';
  ctx.strokeText('GOOOL!', FIELD.width / 2, 320);
  ctx.fillStyle = '#facc15';
  ctx.fillText('GOOOL!', FIELD.width / 2, 320);
  if (state.goalScorer) {
    ctx.font = `bold 64px ${FONT}`;
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1e2a5a';
    ctx.strokeText(state.goalScorer.toUpperCase(), FIELD.width / 2, 440);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.goalScorer.toUpperCase(), FIELD.width / 2, 440);
  }
  ctx.restore();
}

// ---- Perisai tim (RESKIN referensi Hadi) ----------------------------------
// Perisai vector canvas: bingkai emas + wajah harimau (merah) / elang (biru)
// sederhana seperti referensi. (cx, cy) = tengah perisai.
function drawShield(ctx, cx, cy, w, h, team) {
  const x0 = cx - w / 2, y0 = cy - h / 2;
  const s = w / 100;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x0 + w, y0);
  ctx.lineTo(x0 + w, y0 + h * 0.52);
  ctx.quadraticCurveTo(x0 + w, y0 + h * 0.82, cx, y0 + h);
  ctx.quadraticCurveTo(x0, y0 + h * 0.82, x0, y0 + h * 0.52);
  ctx.closePath();
  ctx.fillStyle = team.colour;
  ctx.fill();
  ctx.lineWidth = Math.max(3, w * 0.045);
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();
  ctx.clip();
  if (team === TEAM_HOME) {
    // HARIMAU: telinga kuning, garis dahi hitam, mata, hidung, kumis.
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx - 26 * s, y0 + 30 * s); ctx.lineTo(cx - 8 * s, y0 + 12 * s); ctx.lineTo(cx - 2 * s, y0 + 32 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 26 * s, y0 + 30 * s); ctx.lineTo(cx + 8 * s, y0 + 12 * s); ctx.lineTo(cx + 2 * s, y0 + 32 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f2937';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx + (dx - 5) * s, y0 + 6 * s);
      ctx.lineTo(cx + (dx + 5) * s, y0 + 6 * s);
      ctx.lineTo(cx + dx * s, y0 + 26 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 13 * s, y0 + 48 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 13 * s, y0 + 48 * s, 7 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(cx - 13 * s, y0 + 48 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 13 * s, y0 + 48 * s, 3 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 8 * s, y0 + 66 * s); ctx.lineTo(cx + 8 * s, y0 + 66 * s); ctx.lineTo(cx, y0 + 78 * s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 2 * s;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 20 * s, y0 + 62 * s); ctx.lineTo(cx + side * 38 * s, y0 + 56 * s);
      ctx.moveTo(cx + side * 20 * s, y0 + 68 * s); ctx.lineTo(cx + side * 38 * s, y0 + 70 * s);
      ctx.stroke();
    }
  } else {
    // ELANG: burung putih — sayap membentang, kepala + paruh kuning.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx, y0 + 52 * s);
    ctx.lineTo(cx - 40 * s, y0 + 22 * s);
    ctx.lineTo(cx - 26 * s, y0 + 52 * s);
    ctx.lineTo(cx - 34 * s, y0 + 58 * s);
    ctx.lineTo(cx - 8 * s, y0 + 60 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, y0 + 52 * s);
    ctx.lineTo(cx + 40 * s, y0 + 22 * s);
    ctx.lineTo(cx + 26 * s, y0 + 52 * s);
    ctx.lineTo(cx + 34 * s, y0 + 58 * s);
    ctx.lineTo(cx + 8 * s, y0 + 60 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 10 * s, y0 + 48 * s);
    ctx.lineTo(cx + 10 * s, y0 + 48 * s);
    ctx.lineTo(cx, y0 + 92 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, y0 + 34 * s, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx - 3 * s, y0 + 36 * s);
    ctx.lineTo(cx + 4 * s, y0 + 40 * s);
    ctx.lineTo(cx - 3 * s, y0 + 42 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---- Layar judul (RESKIN referensi Hadi: ref-1) ---------------------------
// Judul raksasa kuning + outline biru, subjudul, dua perisai tim + VS,
// nama tim, tombol MAIN SEKARANG. Latar stadion malam sudah digambar di
// belakang (dimainkan redup di bawah overlay).
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.55)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 104px ${FONT}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1e2a5a';
  ctx.strokeText('KAMPUNG DERBY', FIELD.width / 2, 150);
  ctx.fillStyle = '#facc15';
  ctx.fillText('KAMPUNG DERBY', FIELD.width / 2, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 32px ${FONT}`;
  ctx.fillText('Laga malam di lapangan kampung', FIELD.width / 2, 238);
  // Dua perisai + VS di tengah.
  drawShield(ctx, 430, 400, 190, 220, TEAM_HOME);
  drawShield(ctx, 850, 400, 190, 220, TEAM_AWAY);
  ctx.font = `bold 84px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1e2a5a';
  ctx.strokeText('VS', FIELD.width / 2, 400);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('VS', FIELD.width / 2, 400);
  // Nama tim di bawah perisai.
  ctx.font = `bold 42px ${FONT}`;
  ctx.fillStyle = '#f87171';
  ctx.fillText('HARIMAU (kamu)', 430, 560);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText('ELANG', 850, 560);
  // Tombol MAIN SEKARANG (kuning, seperti referensi).
  ctx.fillStyle = '#facc15';
  roundRect(ctx, 490, 610, 300, 66, 33);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillText('MAIN SEKARANG', FIELD.width / 2, 644);
}

// ---- Layar pilih tim (ala game PS) ----------------------------------------
// Dua kartu tim bersebelahan; yang dipilih ber-border emas + lencana
// "TIM KAMU". Tanpa formasi di layar ini (formasi di layar berikutnya).
function drawTeamSelect(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 54px ${FONT}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#1e2a5a';
  ctx.strokeText('PILIH TIM', FIELD.width / 2, 76);
  ctx.fillStyle = '#facc15';
  ctx.fillText('PILIH TIM', FIELD.width / 2, 76);
  // Subjudul di atas latar gelap.
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, FIELD.width / 2 - 250, 98, 500, 32, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('Pilih tim yang kamu kendalikan di derby ini', FIELD.width / 2, 118);
  const teams = [TEAM_HOME, TEAM_AWAY];
  const roles = { 1: 'KIPER', 2: 'BEK', 5: 'BEK', 9: 'PENYERANG', 10: 'PENYERANG' };
  teams.forEach((team, i) => {
    const c = SELECT_LAYOUT.teamCards[i];
    const selected = state.selectTeam === i;
    ctx.fillStyle = selected ? 'rgba(20,26,40,0.96)' : 'rgba(10,14,22,0.88)';
    roundRect(ctx, c.x, c.y, c.w, c.h, 12);
    ctx.fill();
    ctx.lineWidth = selected ? 5 : 2;
    ctx.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.25)';
    ctx.stroke();
    // Pita warna tim + nama + perisai kecil di kiri pita.
    ctx.fillStyle = team.colour;
    roundRect(ctx, c.x, c.y, c.w, 70, 12);
    ctx.fill();
    ctx.fillRect(c.x, c.y + 58, c.w, 12);
    drawShield(ctx, c.x + 44, c.y + 35, 46, 54, team);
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
    [1, 2, 5, 9, 10].forEach((num, ri) => {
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

// ---- Layar ATUR TIM (8 Des 2026 — referensi Hadi "ATUR TIM HARIMAU") -----
// Kiri: daftar skuad 9 pemain (nomor + nama + STARTER/CADANGAN + CPT/TBK/
// TKL). Tengah: lapangan mini portrait dengan posisi formasi (ketuk posisi
// lalu ketuk pemain di daftar = tukar). Kanan: FORMASI + MENTALITAS +
// PRESSING + KEKUATAN TIM (rata-rata starter lapangan) + KICK OFF!
const MANAGE = {
  left: { x: 24, y: 96, w: 436, h: 592 },
  pitch: { x: 476, y: 96, w: 328, h: 592 },
  right: { x: 820, y: 96, w: 436, h: 592 },
  rowH: 59,
  rowY0: 140,
};

function manageSpotPositions(state, team) {
  const formId = state.formations[team.key];
  const spots = formationSpots(team, formId);
  const starters = state.starters[team.key];
  const attackDir = team === TEAM_HOME ? 1 : -1;
  const px = MANAGE.pitch.x + 16, py = MANAGE.pitch.y + 16;
  const pw = MANAGE.pitch.w - 32, ph = MANAGE.pitch.h - 32;
  return spots.map((s, i) => {
    const num = starters[i];
    const member = SQUADS[team.key].find((m) => m.num === num);
    // Portrait: sumbu serang (world x) -> vertikal (atas = maju),
    // world y -> horizontal. Padding 30 supaya titik + pil nama tidak
    // keluar dari lapangan mini.
    const fwd = attackDir === 1 ? 1 - (s.x - PITCH.x) / PITCH.w : (s.x - PITCH.x) / PITCH.w;
    return {
      slot: i, role: s.role, num,
      name: member ? member.name : NAMES[team.key][num],
      dx: px + 30 + ((s.y - PITCH.y) / PITCH.h) * (pw - 60),
      dy: py + 30 + fwd * (ph - 60),
    };
  });
}

// Hit-test layar ATUR TIM (dipakai main.js): baris skuad, posisi lapangan,
// tombol formasi/mentalitas/pressing, KICK OFF! — dihitung dari state,
// sumber yang sama dengan gambar (tidak ada koordinat ganda).
export function manageLayout(state) {
  const team = state.userTeam ?? TEAM_HOME;
  const left = MANAGE.left;
  const right = MANAGE.right;
  return {
    team,
    rows: SQUADS[team.key].map((_, i) => ({ x: left.x, y: MANAGE.rowY0 + i * MANAGE.rowH, w: left.w, h: 56 })),
    spots: manageSpotPositions(state, team).map((s) => ({ ...s, x: s.dx - 26, y: s.dy - 26, w: 52, h: 52 })),
    formationBtns: FORMATIONS.map((_, i) => ({ x: right.x + (i % 2) * 230, y: 136 + Math.floor(i / 2) * 64, w: 206, h: 56 })),
    mentalityBtns: MENTALITIES.map((_, i) => ({ x: right.x + i * 149, y: 306, w: 138, h: 48 })),
    pressingBtns: PRESSINGS.map((_, i) => ({ x: right.x + i * 149, y: 406, w: 138, h: 48 })),
    kickoffBtn: { x: right.x, y: 620, w: right.w, h: 64 },
  };
}

function drawManageTeam(ctx, state) {
  const team = state.userTeam ?? TEAM_HOME;
  const layout = manageLayout(state);
  const strength = teamStrength(state, team.key);
  const squad = SQUADS[team.key];
  const spots = manageSpotPositions(state, team);

  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  // Judul + perisai + petunjuk.
  drawShield(ctx, 58, 44, 52, 60, team);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`ATUR TIM ${team.name}`, 96, 46);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#c7d2fe';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Ketuk posisi di lapangan, lalu ketuk pemain di daftar', 1256, 46);

  // Panel kiri: SKUAD.
  const left = MANAGE.left;
  ctx.fillStyle = 'rgba(16,22,48,0.95)';
  roundRect(ctx, left.x, left.y, left.w, left.h, 12);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('SKUAD', left.x + 16, 122);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('CPT', 336, 122);
  ctx.fillText('TBK', 384, 122);
  ctx.fillText('TKL', 432, 122);
  squad.forEach((m, i) => {
    const r = layout.rows[i];
    const isStarter = state.starters[team.key].includes(m.num);
    const isSelected = state.managePlayer === m.num;
    ctx.fillStyle = isSelected ? 'rgba(59,82,246,0.8)' : isStarter ? 'rgba(190,40,50,0.32)' : 'rgba(10,14,22,0.55)';
    roundRect(ctx, r.x + 6, r.y, r.w - 12, r.h, 8);
    ctx.fill();
    // Lingkaran nomor: kiper emas, pemain lapangan merah.
    const isGk = m.num === 1 || m.num === 12;
    ctx.fillStyle = isGk ? '#b45309' : '#dc2626';
    ctx.beginPath();
    ctx.arc(r.x + 34, r.y + 28, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(String(m.num), r.x + 34, r.y + 29);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText(m.name, r.x + 66, r.y + 21);
    ctx.fillStyle = isStarter ? '#fbbf24' : '#94a3b8';
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(isStarter ? 'STARTER' : 'CADANGAN', r.x + 66, r.y + 44);
    // Statistik: >=80 hijau seperti referensi.
    [m.cpt, m.tbk, m.tkl].forEach((v, k) => {
      ctx.fillStyle = v >= 80 ? '#4ade80' : '#f8fafc';
      ctx.font = `bold 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(v), 336 + k * 48, r.y + 29);
    });
  });

  // Panel tengah: lapangan mini portrait.
  const pitch = MANAGE.pitch;
  ctx.fillStyle = 'rgba(16,22,48,0.95)';
  roundRect(ctx, pitch.x, pitch.y, pitch.w, pitch.h, 12);
  ctx.fill();
  const mx = pitch.x + 16, my = pitch.y + 16, mw = pitch.w - 32, mh = pitch.h - 32;
  ctx.fillStyle = '#2f8340';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#3a8f47';
  for (let i = 0; i < 7; i += 2) ctx.fillRect(mx, my + (i * mh) / 7, mw, mh / 7);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(mx, my, mw, mh);
  ctx.beginPath();
  ctx.moveTo(mx, my + mh / 2);
  ctx.lineTo(mx + mw, my + mh / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mx + mw / 2, my + mh / 2, 40, 0, Math.PI * 2);
  ctx.stroke();
  // Kotak penalti atas (serang) + bawah (kandang).
  ctx.strokeRect(mx + mw * 0.28, my, mw * 0.44, 62);
  ctx.strokeRect(mx + mw * 0.28, my + mh - 62, mw * 0.44, 62);
  for (const s of spots) {
    const isGk = s.role === 'GK';
    const selected = state.manageSlot === s.slot;
    if (selected) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(s.dx, s.dy, 29, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = isGk ? '#facc15' : team.colour;
    ctx.beginPath();
    ctx.arc(s.dx, s.dy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = isGk ? '#1f2937' : '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(s.num), s.dx, s.dy + 1);
    // Pil nama di bawah titik (di ATAS bila titik di tepi bawah, supaya
    // tidak keluar lapangan mini); nama emas bila posisi terpilih.
    const below = s.dy + 50 <= my + mh;
    const pillY = below ? s.dy + 28 : s.dy - 50;
    ctx.font = `bold 14px ${FONT}`;
    const nw = ctx.measureText(s.name).width + 16;
    ctx.fillStyle = 'rgba(10,14,22,0.9)';
    roundRect(ctx, s.dx - nw / 2, pillY, nw, 22, 11);
    ctx.fill();
    ctx.fillStyle = selected ? '#facc15' : '#ffffff';
    ctx.fillText(s.name, s.dx, pillY + 11);
  }

  // Panel kanan: FORMASI / MENTALITAS / PRESSING / KEKUATAN TIM / KICK OFF!
  const right = MANAGE.right;
  ctx.fillStyle = 'rgba(16,22,48,0.95)';
  roundRect(ctx, right.x, right.y, right.w, right.h, 12);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('FORMASI', right.x + 16, 122);
  FORMATIONS.forEach((f, i) => {
    const b = layout.formationBtns[i];
    const selected = state.selectFormation === i;
    ctx.fillStyle = selected ? '#facc15' : 'rgba(30,42,90,0.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#1f2937' : '#f8fafc';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.name.split(' ')[0], b.x + b.w / 2, b.y + b.h / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('MENTALITAS', right.x + 16, 288);
  MENTALITIES.forEach((m, i) => {
    const b = layout.mentalityBtns[i];
    const selected = state.mentality[team.key] === m.id;
    ctx.fillStyle = selected ? '#facc15' : 'rgba(30,42,90,0.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#1f2937' : '#f8fafc';
    ctx.font = `bold 19px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.name, b.x + b.w / 2, b.y + b.h / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('PRESSING', right.x + 16, 388);
  PRESSINGS.forEach((pr, i) => {
    const b = layout.pressingBtns[i];
    const selected = state.pressing[team.key] === pr.id;
    ctx.fillStyle = selected ? '#facc15' : 'rgba(30,42,90,0.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#1f2937' : '#f8fafc';
    ctx.font = `bold 19px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pr.name, b.x + b.w / 2, b.y + b.h / 2 + 1);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('KEKUATAN TIM', right.x + 16, 488);
  const strengthRows = [
    ['Cepat', strength.cpt],
    ['Tembak', strength.tbk],
    ['Tekel', strength.tkl],
  ];
  strengthRows.forEach(([label, value], i) => {
    const y = 516 + i * 32;
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, right.x + 16, y);
    const barX = right.x + 116, barW = 240;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, barX, y - 6, barW, 12, 6);
    ctx.fill();
    ctx.fillStyle = '#e5484d';
    if (value > 0) {
      roundRect(ctx, barX, y - 6, Math.max(4, (barW * value) / 100), 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(value), right.x + right.w - 16, y);
  });
  const kb = layout.kickoffBtn;
  ctx.fillStyle = '#facc15';
  roundRect(ctx, kb.x, kb.y, kb.w, kb.h, 12);
  ctx.fill();
  ctx.fillStyle = '#1f2937';
  ctx.font = `bold 32px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KICK OFF!', kb.x + kb.w / 2, kb.y + kb.h / 2 + 1);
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

// ---- Layar full-time (RESKIN referensi Hadi: ref-4) ------------------------
// FULL TIME kuning + outline, kartu tim kiri-kanan dengan perisai + skor
// tengah, "MENANG!", daftar pencetak gol per tim + menit, tabel statistik
// tengah dengan bar dua warna, banner emas PEMAIN TERBAIK, confetti.
function drawOver(ctx, state) {
  // Latar stadion digambar di belakang; gelapkan.
  ctx.fillStyle = 'rgba(8,12,20,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Confetti kotak warna-warni (seperti referensi).
  const sqCols = ['#f87171', '#fbbf24', '#ffffff', '#60a5fa', '#34d399'];
  for (let i = 0; i < CONFETTI_DOTS.length; i++) {
    const d = CONFETTI_DOTS[i];
    ctx.fillStyle = sqCols[i % sqCols.length];
    ctx.fillRect(d.x - 3, d.y - 3, 7, 7);
  }
  const { user, opp, userScore, oppScore } = userScorePair(state);
  const hs = state.statsTeam.home;
  const as = state.statsTeam.away;
  const userStats = user === TEAM_HOME ? hs : as;
  const oppStats = user === TEAM_HOME ? as : hs;
  const winner = userScore > oppScore ? user : oppScore > userScore ? opp : null;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // FULL TIME kuning + outline biru gelap.
  ctx.font = `bold 64px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1e2a5a';
  ctx.strokeText('FULL TIME', FIELD.width / 2, 62);
  ctx.fillStyle = '#facc15';
  ctx.fillText('FULL TIME', FIELD.width / 2, 62);
  // Kartu tim: kiri (tim user) + tengah skor + kanan (lawan).
  const cardY = 104, cardH = 118;
  // Kartu kiri.
  ctx.fillStyle = user.dark;
  roundRect(ctx, 120, cardY, 440, cardH, 14);
  ctx.fill();
  drawShield(ctx, 196, cardY + cardH / 2, 84, 96, user);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(user.name, 400, cardY + 46);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`${user.short} FC`, 400, cardY + 86);
  // Kartu skor tengah (krem).
  ctx.fillStyle = '#fef3c7';
  roundRect(ctx, 575, cardY, 150, cardH, 14);
  ctx.fill();
  ctx.fillStyle = '#1e2a5a';
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(`${userScore} - ${oppScore}`, 650, cardY + cardH / 2 + 2);
  // Kartu kanan.
  ctx.fillStyle = opp.dark;
  roundRect(ctx, 740, cardY, 420, cardH, 14);
  ctx.fill();
  drawShield(ctx, 1084, cardY + cardH / 2, 84, 96, opp);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(opp.name, 880, cardY + 46);
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(`${opp.short} FC`, 880, cardY + 86);
  // Pemenang.
  ctx.font = `bold 34px ${FONT}`;
  ctx.fillStyle = winner ? winner.colour : PALETTE.muted;
  ctx.fillText(winner ? `${winner.name} MENANG!` : 'HASIL IMBANG!', FIELD.width / 2, 262);
  // Daftar PENCETAK GOL per tim + menit (dari goalEvents; menit = menit
  // berjalan match 2:00: 0-60 dtk = menit 1', 60-120 dtk = menit 2').
  const goalEvents = (state.goalEvents || []).slice().sort((a, b) => a.elapsed - b.elapsed);
  const minuteOf = (ev) => Math.min(2, Math.floor(ev.elapsed / 60) + 1);
  const homeGoals = goalEvents.filter((ev) => ev.team === TEAM_HOME);
  const awayGoals = goalEvents.filter((ev) => ev.team === TEAM_AWAY);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'left';
  ctx.fillText('PENCETAK GOL', 120, 300);
  ctx.textAlign = 'right';
  ctx.fillText('PENCETAK GOL', 1160, 300);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  homeGoals.forEach((ev, i) => ctx.fillText(`${ev.name} ${minuteOf(ev)}'`, 120, 332 + i * 30));
  ctx.textAlign = 'right';
  awayGoals.forEach((ev, i) => ctx.fillText(`${ev.name} ${minuteOf(ev)}'`, 1160, 332 + i * 30));
  // Tabel statistik TENGAH: angka kiri-kanan, label di tengah, bar dua warna
  // di bawah tiap baris (merah = tim user, biru = lawan).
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
  const panelX = 300, panelY = 300, panelW = 680, rowH = 48;
  const panelH = 24 + rows.length * rowH + 8;
  ctx.fillStyle = 'rgba(20,28,64,0.96)';
  roundRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  rows.forEach(([label, u, o, frac], i) => {
    const y = panelY + 30 + i * rowH;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(String(u), panelX + 24, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(o), panelX + panelW - 24, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(label, panelX + panelW / 2, y);
    // Bar dua warna di bawah angka.
    const barX = panelX + 24;
    const barW = panelW - 48;
    const barY = y + 14;
    ctx.fillStyle = user.colour;
    ctx.fillRect(barX, barY, barW * frac, 7);
    ctx.fillStyle = opp.colour;
    ctx.fillRect(barX + barW * frac, barY, barW * (1 - frac), 7);
  });
  // Banner emas PEMAIN TERBAIK (perisai tim MOTM + nama + gol).
  const motm = manOfTheMatch(state);
  const bannerY = panelY + panelH + 22;
  ctx.fillStyle = '#facc15';
  roundRect(ctx, 360, bannerY, 560, 64, 14);
  ctx.fill();
  if (motm && motm.team) {
    drawShield(ctx, 408, bannerY + 32, 44, 50, motm.team);
    ctx.fillStyle = '#1f2937';
    ctx.textAlign = 'center';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillText('PEMAIN TERBAIK', 660, bannerY + 22);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`${motm.name} #${motm.num} (${motm.goals} gol)`, 660, bannerY + 46);
  }
  ctx.fillStyle = '#facc15';
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Tekan Enter atau ketuk layar untuk main lagi', FIELD.width / 2, 676);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, t) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawSkyAndStands(ctx, state, t);
    drawPitch(ctx);
    drawLightBeams(ctx);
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
    // Pil nama + stamina digambar sesudah gawang depan supaya tidak
    // tertutup tiang (perbaikan 8 Des 14:45 WIB).
    for (const it of items) if (it.kind === 'p') drawNameTag(ctx, it.p, t);
    drawScoreBug(ctx, state);
    if (state.screen === SCREEN_PLAY) {
      drawHud(ctx, state);
    }
    drawGoalBanner(ctx, state);
    if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
    else if (state.screen === SCREEN_SELECT_TEAM) drawTeamSelect(ctx, state);
    else if (state.screen === SCREEN_SELECT_FORMATION) drawManageTeam(ctx, state);
    else if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (state.screen === SCREEN_OVER) drawOver(ctx, state);
  }
  return { draw };
}
