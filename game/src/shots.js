// Screenshot staging: each shot sets the world to one exact, deterministic
// scene, so the screenshots are real renders of this game's own code.
// Shots (8 Des 2026, revisi Hadi — masing-masing tampil SATU hal):
// 1-match = di lapangan aja (main biasa, TANPA momen gol), 2-title = layar
// judul KAMPUNG DERBY (pilih tim DIHAPUS 8 Des 15:09 WIB, perintah Hadi —
// di gambar rekomendasi tidak ada pilih tim), 3-formation = layar Atur Tim
// + susunan pemain, 4-fulltime = statistik kedua tim. Staging 'goal' lama
// (momen gol Fajar) tetap ada di kode sebagai bukti fitur gol (banner,
// kiper tergeletak, tribun bersorak), hanya tidak dipakai di set screenshot.
import { PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_SELECT_FORMATION, SCREEN_TITLE } from './render.js';

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

function setPlayer(state, team, num, x, y, fx, fy, stamina = 100) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  p.fx = fx; p.fy = fy;
  p.celebrate = false; p.lying = false;
  // STAMINA (RONDE 3): nilai panggung per shot — momen yang diambil
  // sudah di tengah/akhir laga, jadi bar stamina sebagian berkurang
  // (pemain baru sprint), bukan semua penuh. Mekaniknya sendiri hidup
  // di world.js; ini hanya memilih momennya, sama seperti skor/jam.
  p.stamina = stamina; p.exhausted = false;
  return p;
}

function stageCommon(state, home, away, clock) {
  state.score.home = home;
  state.score.away = away;
  state.clock = clock;
  state.screen = SCREEN_PLAY;
  state.staged = true; // screenshot staging: sembunyikan hint kontrol
  state.goalBanner = 0;
  state.goalScorer = null;
  state.scorers = [];
  state.charge = null; // power bar staging di-reset per shot (v12)
  state.celebrate = 0;
  state.confetti = [];
  state.crowd = 0.3;
  state.stats.passes = 3;
  state.stats.shots = 2;
  state.stats.tackles = 4;
  state.stats.goals = home + away;
  // Statistik per tim (default seimbang; full-time menimpanya dengan angka
  // akhir yang realistis).
  state.statsTeam = {
    home: { passes: 3, shots: 2, tackles: 4, goals: home },
    away: { passes: 2, shots: 1, tackles: 3, goals: away },
  };
  for (const p of state.players) p.controlled = false;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.shooter = null;
  state.ball.trail = [];
  state.ball.z = 0; state.ball.vz = 0;
  state.feed = []; // ticker LIVE mulai kosong di setiap staging
}

export function stageShot(name, state) {
  if (name === 'title') {
    // SHOT 2 — LAYAR JUDUL (ref-1 Hadi): KAMPUNG DERBY + perisai + HARIMAU
    // (kamu) vs ELANG + MAIN SEKARANG. Pemain dipanggung di posisi kickoff
    // di belakang overlay redup, seperti layar judul aslinya.
    stageCommon(state, 0, 0, 120);
    state.userTeam = TEAM_HOME;
    state.selectFormation = 0;
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0);
    setPlayer(state, TEAM_HOME, 2, CENTRE.x - 260, CENTRE.y - 150, 1, 0);
    setPlayer(state, TEAM_HOME, 5, CENTRE.x - 260, CENTRE.y + 150, 1, 0);
    setPlayer(state, TEAM_HOME, 9, CENTRE.x + 120, CENTRE.y - 90, 1, 0, 88);
    setPlayer(state, TEAM_HOME, 10, CENTRE.x - 24, CENTRE.y + 10, 1, 0, 82);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, CENTRE.x + 260, CENTRE.y - 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 5, CENTRE.x + 260, CENTRE.y + 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 9, CENTRE.x - 120, CENTRE.y - 90, -1, 0, 94);
    setPlayer(state, TEAM_AWAY, 10, CENTRE.x - 120, CENTRE.y + 90, -1, 0, 90);
    state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.screen = SCREEN_TITLE;
    return { screen: SCREEN_TITLE, best: state.best };
  }
  if (name === 'formation') {
    // SHOT 3 — LAYAR ATUR TIM: tim terpilih Harimau, formasi 2-2
    // Seimbang/Normal terpilih, daftar skuad + lapangan mini + panel kanan.
    stageCommon(state, 0, 0, 120);
    state.userTeam = TEAM_HOME;
    state.selectFormation = 0;
    state.formations = { home: 'balanced', away: 'balanced' };
    state.mentality = { home: 'seimbang', away: 'seimbang' };
    state.pressing = { home: 'normal', away: 'normal' };
    state.manageSlot = 4;
    state.managePlayer = 10;
    state.screen = SCREEN_SELECT_FORMATION;
    return { screen: SCREEN_SELECT_FORMATION, best: state.best };
  }
  if (name === 'match') {
    // SHOT 1 (REVISI v11 8 Des 18:10 WIB — "PERTANDINGAN TERASA HIDUP"):
    // BUKAN kickoff lagi. Menit 2' pertandingan BERJALAN: Harimau menyerang
    // ke kanan, pemain TERSEBAR di posisi permainan sungguhan (bek di
    // belakang, gelandang menyebar, penyerang maju) — 7 dari 10 pemain
    // lapangan TIDAK lagi bergerombol di lingkaran tengah, setengah bawah
    // lapangan terisi (Joko sprint di kiri bawah, Eko di kanan bawah).
    // Bola SEDANG DIOPER Budi -> Agus (bukan di kaki diam): bola di
    // tengah lintasan operan + JEJAK OPERAN + kecepatan 560 (garis
    // lintasan digambar render.js). Joko SPRINT (vx/vy 280, di atas ambang
    // sprint 200 — garis gerak + kaki mengayun). Skor 0-0, menit 2'
    // (clock 55), TANPA banner GOOOL / selebrasi / kiper berlutut.
    // Ticker LIVE diisi event yang konsisten dengan statistik panggung
    // (operan 5, tekel 3).
    // REVISI 8 Des 18:20 WIB (poin 3 Hadi): Joko digeser ke (380,600)
    // supaya sepertiga kiri-bawah tidak kosong lagi. STAGING SAJA —
    // stageShot hanya dipakai ?shot= (main.js), posisi awal permainan
    // nyata diatur resetPositions di world.js, jadi AI/formasi/kickoff
    // tidak berubah.
    stageCommon(state, 0, 0, 55);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0, 92);
    setPlayer(state, TEAM_HOME, 2, 360, 250, 1, 0, 86);
    const joko = setPlayer(state, TEAM_HOME, 5, 380, 600, 1, -0.2, 70);
    joko.vx = 225; joko.vy = -166; // sprint ke arah lintasan operan
    const agus = setPlayer(state, TEAM_HOME, 9, 830, 320, -1, 0.3, 74);
    agus.vx = -120; agus.vy = 60; // berlari menyongsong operan
    const budi = setPlayer(state, TEAM_HOME, 10, 600, 470, 1, -0.4, 58);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0, 90);
    setPlayer(state, TEAM_AWAY, 2, 920, 250, -1, 0, 84);
    const dedi = setPlayer(state, TEAM_AWAY, 5, 900, 430, -1, 0, 80);
    dedi.vx = -70; dedi.vy = -50; // menutup Agus
    setPlayer(state, TEAM_AWAY, 9, 640, 300, -1, 0.2, 62);
    setPlayer(state, TEAM_AWAY, 10, 760, 500, -1, 0, 78);
    // Bola di tengah lintasan operan Budi (600,470) -> Agus (830,320).
    state.ball.x = 700; state.ball.y = 405; state.ball.z = 0;
    state.ball.vx = 469; state.ball.vy = -307; state.ball.vz = 0;
    state.ball.trail = [
      { x: 612, y: 463 }, { x: 642, y: 447 }, { x: 670, y: 428 }, { x: 692, y: 412 },
    ];
    state.ball.owner = null;
    state.ball.receiver = agus;
    state.ball.passer = budi;
    state.controlled = budi; budi.controlled = true;
    // POWER BAR (v12): Budi sedang mengisi operan ~70% (bar kuning di
    // atas pil namanya) — bar power terlihat jelas di shot 1. Charge
    // staging saja, bukan aksi nyata; bola tetap di tengah lintasan
    // operan seperti sebelumnya.
    state.charge = { type: 'pass', player: budi, t: 0.63, power: 0.7 };
    state.feed = [
      { minute: 2, text: 'Budi mengoper ke Agus' },
      { minute: 2, text: 'Tekel bersih oleh Joko' },
      { minute: 1, text: 'Fajar mengoper ke Eko' },
    ];
    state.stats.passes = 5; state.stats.shots = 2; state.stats.tackles = 3;
    state.statsTeam = {
      home: { passes: 5, shots: 2, tackles: 3, goals: 0 },
      away: { passes: 4, shots: 1, tackles: 2, goals: 0 },
    };
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'kickoff') {
    stageCommon(state, 0, 0, 120);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0);
    setPlayer(state, TEAM_HOME, 2, CENTRE.x - 260, CENTRE.y - 150, 1, 0);
    setPlayer(state, TEAM_HOME, 5, CENTRE.x - 260, CENTRE.y + 150, 1, 0);
    setPlayer(state, TEAM_HOME, 9, CENTRE.x + 120, CENTRE.y - 90, 1, 0, 88);
    const kicker = setPlayer(state, TEAM_HOME, 10, CENTRE.x - 24, CENTRE.y + 10, 1, 0, 82);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, CENTRE.x + 260, CENTRE.y - 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 5, CENTRE.x + 260, CENTRE.y + 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 9, CENTRE.x - 120, CENTRE.y - 90, -1, 0, 94);
    setPlayer(state, TEAM_AWAY, 10, CENTRE.x - 120, CENTRE.y + 90, -1, 0, 90);
    state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = kicker;
    state.controlled = kicker; kicker.controlled = true;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'goal') {
    // Varian kedua: gol BALASAN Elang di gawang kiri — bukan duplikat cover.
    // Skor 1-1, jam 00:35, pencetak gol biru merayakan, kiper Harimau jatuh.
    stageCommon(state, 1, 1, 35);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 55, CENTRE.y - 30, 1, 0, 62).lying = true;
    setPlayer(state, TEAM_HOME, 2, 420, 280, 1, 0, 90);
    setPlayer(state, TEAM_HOME, 5, 480, 500, 1, 0, 86);
    setPlayer(state, TEAM_HOME, 9, 700, 300, 1, 0, 80);
    setPlayer(state, TEAM_HOME, 10, 760, 430, 1, 0, 70);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0, 92);
    setPlayer(state, TEAM_AWAY, 2, 380, 260, -1, 0, 88);
    setPlayer(state, TEAM_AWAY, 5, 460, 520, -1, 0, 84);
    const scorer = setPlayer(state, TEAM_AWAY, 9, 190, 330, 1, 0.3, 55);
    scorer.celebrate = true;
    setPlayer(state, TEAM_AWAY, 10, 560, 460, -1, 0, 78);
    state.ball.x = PITCH.x + 16; state.ball.y = CENTRE.y + 8; state.ball.z = 0;
    state.ball.vx = -90; state.ball.vy = 30; state.ball.vz = 0;
    state.ball.trail = [{ x: 220, y: 380 }, { x: 190, y: 372 }, { x: 165, y: 366 }];
    state.goalTeam = TEAM_AWAY;
    state.goalBanner = 2.2;
    state.goalScorer = 'Fajar';
    state.scorers = ['Fajar'];
    state.crowd = 1;
    // REVISI 8 Des 08:28 WIB: confetti DIHAPUS (lihat shot 'match').
    state.confetti = [];
    state.controlled = scorer; scorer.controlled = true;
    state.stats.passes = 11; state.stats.shots = 6; state.stats.tackles = 8;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'fulltime') {
    stageCommon(state, 2, 1, 0);
    state.screen = SCREEN_OVER;
    state.scorers = ['Budi', 'Agus', 'Fajar']; // 3 gol = 3 nama (BRUTUS 8 Des:
    // Fajar pencetak 1-1 di shot 'goal' sebelumnya tidak tercantum).
    // Timeline gol (elapsed detik sejak kick-off, konsisten dengan shot
    // gol lama: Budi 01:23 tersisa = 37 dtk, Fajar 00:35 tersisa = 85 dtk,
    // Agus gol penentu di akhir laga).
    // PERBAIKAN 8 Des 18:20 WIB (temuan Hadi): gol ke-3 BUKAN Eko — Eko
    // itu ELANG #10 (config.js away), jadi di daftar Harimau dia salah
    // tim. Gol penentu diganti Agus #9 Harimau; skor tetap 2-1, menit
    // tetap Budi 1' / Fajar 2' / Agus 2'.
    state.goalEvents = [
      { name: 'Budi', team: TEAM_HOME, elapsed: 37 },
      { name: 'Fajar', team: TEAM_AWAY, elapsed: 85 },
      { name: 'Agus', team: TEAM_HOME, elapsed: 102 },
    ];
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0, 70);
    setPlayer(state, TEAM_HOME, 2, 700, 280, 1, 0, 58);
    setPlayer(state, TEAM_HOME, 5, 660, 500, 1, 0, 65);
    setPlayer(state, TEAM_HOME, 9, 980, 300, 1, 0, 60);
    setPlayer(state, TEAM_HOME, 10, 900, 420, 1, 0, 52);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0, 72);
    setPlayer(state, TEAM_AWAY, 2, 800, 300, -1, 0, 62);
    setPlayer(state, TEAM_AWAY, 5, 760, 500, -1, 0, 66);
    setPlayer(state, TEAM_AWAY, 9, 600, 320, -1, 0, 55);
    setPlayer(state, TEAM_AWAY, 10, 560, 460, -1, 0, 48);
    state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.stats.passes = 14; state.stats.shots = 8; state.stats.tackles = 11;
    // Statistik PER TIM (final): Harimau 2 gol, Elang 1 gol — kedua tim
    // kebaca di tabel statistik layar full-time. Penguasaan bola dipanggung
    // 55/45 (66 dtk vs 54 dtk dari 120 dtk match) — wajar untuk tim menang.
    state.statsTeam = {
      home: { passes: 14, shots: 8, tackles: 11, goals: 2, possession: 66 },
      away: { passes: 11, shots: 6, tackles: 8, goals: 1, possession: 54 },
    };
    return { screen: SCREEN_OVER, best: state.best };
  }
  return { screen: state.screen, best: state.best };
}
