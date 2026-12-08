// Kampung Derby simulation: 5v5 top-down soccer on a fixed pitch.
// Harimau (red) defends the left goal and attacks right; Elang (blue) the
// reverse. One match lasts MATCH_SECONDS; the clock only runs in play.
import { AI, BALL, FORMATIONS, GOAL, MATCH_SECONDS, NAMES, PITCH, PLAYER, POWER, SKILLS, SQUADS, STAMINA, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_GOAL = 'goal';
export const EVENT_OVER = 'over';

// Power 0..1 (tahan tombol untuk mengisi, lepas untuk mengeksekusi).
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
const LEFT_GOAL_X = PITCH.x;
const RIGHT_GOAL_X = PITCH.x + PITCH.w;
const CROSSBAR = 26;

// Susunan posisi per formasi (8 Des 2026 — menu formasi ala PS).
// 'attacking' = arah serang tim (+1 Harimau ke kanan, -1 Elang ke kiri);
// gx = garis gawang sendiri. Peran menentukan perilaku AI: DF bertahan di
// kandang, FW maju saat tim menguasai bola, MF netral (dukungan).
const FORMATION_SPOTS = {
  balanced: (attacking, gx) => [
    { role: 'GK', num: 1, x: gx, y: CENTRE.y },
    { role: 'DF', num: 2, x: CENTRE.x - attacking * 260, y: CENTRE.y - 150 },
    { role: 'DF', num: 5, x: CENTRE.x - attacking * 260, y: CENTRE.y + 150 },
    { role: 'FW', num: 9, x: CENTRE.x + attacking * 120, y: CENTRE.y - 90 },
    { role: 'FW', num: 10, x: CENTRE.x + attacking * 120, y: CENTRE.y + 90 },
  ],
  diamond: (attacking, gx) => [
    { role: 'GK', num: 1, x: gx, y: CENTRE.y },
    { role: 'DF', num: 2, x: CENTRE.x - attacking * 320, y: CENTRE.y },
    { role: 'MF', num: 5, x: CENTRE.x - attacking * 100, y: CENTRE.y - 170 },
    { role: 'MF', num: 9, x: CENTRE.x - attacking * 100, y: CENTRE.y + 170 },
    { role: 'FW', num: 10, x: CENTRE.x + attacking * 180, y: CENTRE.y },
  ],
  attack: (attacking, gx) => [
    { role: 'GK', num: 1, x: gx, y: CENTRE.y },
    { role: 'DF', num: 2, x: CENTRE.x - attacking * 300, y: CENTRE.y },
    { role: 'FW', num: 5, x: CENTRE.x + attacking * 60, y: CENTRE.y - 180 },
    { role: 'FW', num: 9, x: CENTRE.x + attacking * 150, y: CENTRE.y },
    { role: 'FW', num: 10, x: CENTRE.x + attacking * 60, y: CENTRE.y + 180 },
  ],
  defend: (attacking, gx) => [
    { role: 'GK', num: 1, x: gx, y: CENTRE.y },
    { role: 'DF', num: 2, x: CENTRE.x - attacking * 280, y: CENTRE.y - 170 },
    { role: 'DF', num: 5, x: CENTRE.x - attacking * 320, y: CENTRE.y },
    { role: 'DF', num: 9, x: CENTRE.x - attacking * 280, y: CENTRE.y + 170 },
    { role: 'FW', num: 10, x: CENTRE.x + attacking * 150, y: CENTRE.y },
  ],
};

export function formationSpots(team, formId) {
  const attacking = team === TEAM_HOME ? 1 : -1;
  const gx = team === TEAM_HOME ? LEFT_GOAL_X + 30 : RIGHT_GOAL_X - 30;
  return (FORMATION_SPOTS[formId] ?? FORMATION_SPOTS.balanced)(attacking, gx);
}

function formation(team, formId, starters) {
  // Susunan starter per SLOT (indeks), bukan per nomor: formasi bisa
  // mengubah peran slot, dan tukar pemain di layar ATUR TIM mengubah
  // nomor di slot itu. stats dari data skuad (CPT/TBK/TKL).
  return formationSpots(team, formId).map((s, i) => {
    const num = starters[i];
    const m = SQUADS[team.key].find((x) => x.num === num);
    return { ...s, num, name: m ? m.name : NAMES[team.key][num], stats: statsFor(team.key, num) };
  });
}

// Data skuad per nomor (CPT/TBK/TKL) — fallback 70 bila nomor tak dikenal.
function statsFor(teamKey, num) {
  const m = SQUADS[teamKey].find((s) => s.num === num);
  return m ? { cpt: m.cpt, tbk: m.tbk, tkl: m.tkl } : { cpt: 70, tbk: 70, tkl: 70 };
}

// Tukar pemain di layar ATUR TIM: masukkan nomor skuad ke slot starter.
// Bila nomor itu sudah starter di slot lain, kedua starter bertukar slot;
// bila cadangan, ia menggantikan starter lama (yang jadi cadangan).
export function swapIntoSlot(state, teamKey, slot, squadNum) {
  const starters = state.starters[teamKey];
  if (!starters || starters[slot] === squadNum) return false;
  const other = starters.indexOf(squadNum);
  if (other >= 0) starters[other] = starters[slot];
  starters[slot] = squadNum;
  return true;
}

// KEKUATAN TIM (layar ATUR TIM): rata-rata CPT/TBK/TKL 4 pemain lapangan
// starter (kiper TIDAK dihitung), dibulatkan. Buktinya: starter Harimau
// CPT (70+76+84+80)/4 = 77,5 -> 78; TBK (60+68+82+88)/4 = 74,5 -> 75;
// TKL (86+78+58+64)/4 = 71,5 -> 72 — sama persis dengan referensi Hadi.
export function teamStrength(state, teamKey) {
  const starters = state.starters[teamKey];
  const outfield = starters.slice(1).map((num) => statsFor(teamKey, num));
  const avg = (k) => Math.round(outfield.reduce((a, s) => a + s[k], 0) / outfield.length);
  return { cpt: avg('cpt'), tbk: avg('tbk'), tkl: avg('tkl') };
}

export function formationById(id) {
  return FORMATIONS.find((f) => f.id === id) ?? FORMATIONS[0];
}

function makePlayer(team, spot, slot) {
  return {
    team, role: spot.role, num: spot.num, name: spot.name, slot, stats: spot.stats,
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    vx: 0, vy: 0, fx: team === TEAM_HOME ? 1 : -1, fy: 0,
    tackleCd: 0, shootCd: 0, passCd: 0, receiveCd: 0, controlled: false, celebrate: false, lying: false,
    stamina: STAMINA.max, exhausted: false,
    stepoverCd: 0, stepoverT: 0, stumble: 0, // skill gerak v12
  };
}

function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    // Formasi PER TIM + starter PER SLOT: nomor/nama/stats/peran pemain
    // diambil dari starter slot itu (tukar pemain di layar ATUR TIM
    // langsung tercermin di sini, termasuk sesudah gol).
    const formId = state.formations[p.team.key];
    const spot = formation(p.team, formId, state.starters[p.team.key])[p.slot];
    p.num = spot.num;
    p.name = spot.name;
    p.stats = spot.stats;
    p.role = spot.role;
    p.x = spot.x; p.y = spot.y; p.homeX = spot.x; p.homeY = spot.y;
    p.vx = 0; p.vy = 0; p.tackleCd = 0; p.shootCd = 0; p.passCd = 0; p.celebrate = false; p.lying = false;
    p.stamina = STAMINA.max; p.exhausted = false;
    p.stepoverCd = 0; p.stepoverT = 0; p.stumble = 0;
    p.fx = p.team === TEAM_HOME ? 1 : -1; p.fy = 0;
  }
  // Reset posisi (kick-off / sesudah gol) membatalkan charge power yang
  // sedang berjalan — bola berpindah tangan, charge tidak boleh nyangkut.
  state.charge = null;
  // Kick-off selalu diambil pemain slot 4 (FW terakhir di semua formasi)
  // — nomornya bisa berubah bila starter ditukar (mis. Budi <-> Ucup).
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.slot === 4);
  state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
  state.ball.z = 0; state.ball.vz = 0; state.ball.vx = 0; state.ball.vy = 0;
  state.ball.owner = kicker;
  state.ball.receiver = null;
  state.ball.passer = null;
  state.ball.shooter = null;
  state.ball.trail = [];
  state.ball.lastTouch = kickoffTeam;
  state.ball.lastTouchPlayer = null;
  kicker.receiveCd = 0.25;
  kicker.x = CENTRE.x - 24; kicker.y = CENTRE.y + 10;
  state.controlled = kicker;
  kicker.controlled = true;
}

export function createWorld(random) {
  // Starter kanonis per SLOT (indeks formasi): [GK, DF, DF, FW, FW] di 2-2.
  const starters = { home: [1, 2, 5, 9, 10], away: [1, 2, 5, 9, 10] };
  const players = [];
  for (const team of [TEAM_HOME, TEAM_AWAY]) {
    formation(team, 'balanced', starters[team.key]).forEach((spot, slot) => players.push(makePlayer(team, spot, slot)));
  }
  const state = {
    screen: 'title',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: CENTRE.x, y: CENTRE.y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, receiver: null, trail: [], lastTouch: TEAM_HOME, lastTouchPlayer: null, shooter: null },
    controlled: null,
    // POWER BAR (v12): charge yang sedang berjalan, null bila tidak ada.
    // { type: 'pass'|'shoot', player, t (detik ditahan), power (0..1) }.
    // Hanya pemain yang dikontrol (Harimau); AI tidak pernah mengisi
    // charge — AI memanggil passBall/shootBall tanpa argumen (power 0).
    charge: null,
    goalBanner: 0,
    goalTeam: null,
    goalScorer: null,
    scorers: [],
    // Riwayat gol untuk timeline layar full-time: { name, team, elapsed }
    // (elapsed = detik sejak kick-off, 0..120).
    goalEvents: [],
    celebrate: 0,
    confetti: [],
    crowd: 0.25,
    stats: { passes: 0, shots: 0, tackles: 0, goals: 0 },
    // Statistik PER TIM (8 Des 2026 — layar full-time): supaya kedua tim
    // kebaca di statistik akhir, bukan cuma total gabungan.
    statsTeam: {
      home: { passes: 0, shots: 0, tackles: 0, goals: 0, possession: 0 },
      away: { passes: 0, shots: 0, tackles: 0, goals: 0, possession: 0 },
    },
    events: [],
    // Umpan balik pertandingan LANGSUNG (8 Des 2026, v11 "pertandingan
    // terasa hidup"): 3 event terakhir {minute, text} untuk ticker LIVE di
    // layar match. Diisi dari event NYATA (operan/tekel/gol/kick-off),
    // bukan teks mati — staging hanya mengisi momen yang sama seperti
    // skor/jam/statistik.
    feed: [],
    random,
    muted: false,
    best: 0,
    // Pilihan pemain (layar Atur Tim, ala game PS):
    // userTeam = tim yang dikendalikan (selalu Harimau — layar pilih tim
    // dihapus 8 Des 15:09 WIB, perintah Hadi); formations per tim (lawan
    // selalu 'balanced'); selectFormation = indeks formasi di layar.
    userTeam: TEAM_HOME,
    formations: { home: 'balanced', away: 'balanced' },
    selectFormation: 0,
    // ATUR TIM (8 Des 2026, referensi Hadi): starter per slot (tukar di
    // layar), mentalitas + pressing per tim (lawan selalu Seimbang/Normal).
    starters,
    mentality: { home: 'seimbang', away: 'seimbang' },
    pressing: { home: 'normal', away: 'normal' },
    // Pilihan di layar ATUR TIM: slot yang dipilih di lapangan + pemain
    // yang dipilih di daftar (default Budi, seperti referensi).
    manageSlot: 4,
    managePlayer: 10,
  };
  resetPositions(state, TEAM_HOME);
  return state;
}

export function teamStats(state, team) {
  return state.statsTeam[team.key];
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + 14, Math.min(PITCH.x + PITCH.w - 14, p.x));
  p.y = Math.max(PITCH.y + 14, Math.min(PITCH.y + PITCH.h - 14, p.y));
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearestToBall(state, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (team && p.team !== team) continue;
    const d = dist(p, state.ball);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// Nearest player of a team that the human is NOT controlling: the AI
// presser/chaser, so an AI teammate always presses even when the human
// is the nearest player to the ball.
function nearestFreeToBall(state, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.controlled) continue;
    const d = dist(p, state.ball);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function setControlled(state, player) {
  if (state.controlled) state.controlled.controlled = false;
  state.controlled = player;
  if (player) player.controlled = true;
}

// Ticker LIVE: catat satu event pertandingan nyata. Menit = menit berjalan
// match 2:00 (0-60 dtk = menit 1', 60-120 dtk = menit 2'). Hanya 3 entri
// terakhir yang disimpan (ticker cuma menampilkan 1-2).
function pushFeed(state, text) {
  const elapsed = Math.max(0, MATCH_SECONDS - state.clock);
  const minute = Math.min(2, Math.floor(elapsed / 60) + 1);
  state.feed.unshift({ minute, text });
  if (state.feed.length > 3) state.feed.length = 3;
}

export function passBall(state, power = 0) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  if (carrier.passCd > 0) return false;
  carrier.passCd = PLAYER.passCooldown;
  const mates = state.players.filter((p) => p.team === carrier.team && p !== carrier);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - carrier.x;
    const dy = m.y - carrier.y;
    const d = Math.hypot(dx, dy);
    const align = (dx * carrier.fx + dy * carrier.fy) / Math.max(d, 1);
    const forward = carrier.team === TEAM_HOME ? dx : -dx;
    const score = align * 2 + forward / 400 - d / 900;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (!best) return false;
  const lead = 0.35;
  const tx = best.x + best.vx * lead;
  const ty = best.y + best.vy * lead;
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy);
  // POWER (v12): tap = power 0 = faktor 1,0 (perilaku lama persis);
  // hold penuh = 1,5x. Arah operan tetap ke rekan terbaik seperti dulu.
  const factor = POWER.passMin + (POWER.passMax - POWER.passMin) * clamp01(power);
  state.ball.vx = (dx / d) * BALL.passSpeed * factor;
  state.ball.vy = (dy / d) * BALL.passSpeed * factor;
  state.ball.owner = null;
  state.ball.receiver = best;
  state.ball.passer = carrier;
  state.ball.shooter = null; // operan memulai fase baru: tembakan lama
  // tidak boleh lagi dikreditkan bila bola ini berujung gol (atribusi
  // gol bunuh diri, 8 Des 18:20 WIB).
  state.ball.lastTouch = carrier.team;
  state.ball.lastTouchPlayer = carrier;
  state.stats.passes += 1;
  teamStats(state, carrier.team).passes += 1;
  pushFeed(state, `${carrier.name} mengoper ke ${best.name}`);
  return true;
}

export function shootBall(state, power = 0) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  if (carrier.shootCd > 0) return false;
  carrier.shootCd = PLAYER.shootCooldown;
  // TBK (tembak): penembak bagus menendang lebih keras + lebih akurat
  // (simpangan bidikan mengecil). TBK 88 -> power 1,07 & simpangan ±65;
  // TBK 40 -> power 0,95 & simpangan ±84.
  const tbk = carrier.stats?.tbk ?? 70;
  const tbkPower = 0.85 + tbk / 400;
  const spread = 1 - tbk / 250;
  const goalX = carrier.team === TEAM_HOME ? RIGHT_GOAL_X : LEFT_GOAL_X;
  // POWER (v12): tap = power 0 = faktor 1,0 (perilaku lama persis);
  // hold penuh = 1,6x + sedikit simpangan ekstra (risk/reward).
  const p = clamp01(power);
  const factor = POWER.shootMin + (POWER.shootMax - POWER.shootMin) * p;
  const effSpread = spread + POWER.shootSpreadBonus * p;
  const aimY = CENTRE.y + (state.random ? state.random.range(-100, 100) * effSpread : 0) + carrier.fy * 40;
  const dx = goalX - state.ball.x;
  const dy = aimY - state.ball.y;
  const d = Math.hypot(dx, dy);
  state.ball.vx = (dx / d) * BALL.shootSpeed * tbkPower * factor;
  state.ball.vy = (dy / d) * BALL.shootSpeed * tbkPower * factor;
  state.ball.vz = 110;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.passer = null;
  state.ball.shooter = carrier; // pencetak potensial: dicatat untuk banner gol
  state.ball.lastTouch = carrier.team;
  state.ball.lastTouchPlayer = carrier;
  state.ball.gkError = state.random ? state.random.range(-30, 30) : 0;
  state.stats.shots += 1;
  teamStats(state, carrier.team).shots += 1;
  return true;
}

// ---- POWER BAR (v12): tahan X/Spasi, lepas = eksekusi -----------------
// beginCharge dipanggil main.js saat tombol ditekan (wasPressed); charge
// diakumulasi + dieksekusi di updateCharge (akhir tiap langkah sim, jadi
// perubahan penguasaan bola dalam langkah itu langsung terlihat).
// Satu charge dalam satu waktu; charge baru diabaikan bila sudah ada.
export function beginCharge(state, type) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team !== state.userTeam) return false;
  if (state.controlled !== carrier) return false;
  if (state.charge) return false;
  state.charge = { type, player: carrier, t: 0, power: 0 };
  return true;
}

export function cancelCharge(state) {
  state.charge = null;
}

// Dipanggil di AKHIR updateWorld (sesudah updateBall): semua perubahan
// penguasaan bola langkah ini sudah terjadi, jadi pembatalan tidak
// terlambat satu langkah.
export function updateCharge(state, input, dt, sound) {
  const c = state.charge;
  if (!c) return;
  // Batal: pemain yang dikontrol berganti, atau bola tidak lagi di kaki
  // pemain yang mengisi charge (direbut / lepas / gol / goal kick).
  if (state.controlled !== c.player || state.ball.owner !== c.player) {
    state.charge = null;
    return;
  }
  const key = c.type === 'pass' ? 'pass' : 'shoot';
  if (input.isHeld(key)) {
    c.t += dt;
    c.power = Math.min(1, c.t / (POWER.chargeMs / 1000));
    return;
  }
  // Tombol dilepas: eksekusi dengan power yang terkumpul. Tap cepat =
  // power ~0 = perilaku lama persis. Cooldown ditangani passBall/
  // shootBall (return false = tidak terjadi apa-apa, charge hangus).
  state.charge = null;
  if (c.type === 'pass') {
    if (passBall(state, c.power) && sound) sound.pass();
  } else {
    if (shootBall(state, c.power) && sound) sound.kick(0.3 + 0.7 * c.power);
  }
}

function awardGoal(state, team) {
  if (team === TEAM_HOME) state.score.home += 1;
  else state.score.away += 1;
  state.stats.goals += 1;
  teamStats(state, team).goals += 1;
  state.goalTeam = team;
  // Nama pencetak gol dari penembak terakhir (jatuh kembali ke nama tim
  // bila tidak ada — banner tidak pernah kosong).
  // ATURAN ATRIBUSI (8 Des 18:20 WIB, perbaikan bug Eko): penembak hanya
  // sah bila timnya = tim yang mencetak gol. Tanpa penembak yang sah
  // (mis. bola hasil operan/tekel lawan menggelinding ke gawang sendiri
  // — deteksi gol di updateWorld murni posisional), gol TETAP tercatat
  // supaya jumlah nama di daftar = jumlah gol, tidak ada entri null:
  //   - sentuhan terakhir dari tim pencetak (mis. operan yang masuk) ->
  //     sentuhan itu yang dicatat sebagai pencetak gol;
  //   - sentuhan terakhir dari tim lawan -> GOL BUNUH DIRI, dicatat di
  //     goalEvents dengan label "(bd)" dan di feed, tapi TIDAK masuk
  //     state.scorers supaya MOTM tetap dari pencetak gol sungguhan;
  //   - tanpa info sentuhan sama sekali -> "Gol bunuh diri" generik.
  // Skor dan logika AI tidak disentuh — hanya atribusi/label.
  const shooter = state.ball.shooter;
  const scorer = shooter && shooter.team === team ? shooter.name : null;
  state.goalScorer = scorer;
  if (scorer) {
    state.scorers.push(scorer);
    // Catat menit gol untuk timeline full-time (elapsed detik sejak kick-off).
    state.goalEvents.push({ name: scorer, team, elapsed: MATCH_SECONDS - state.clock });
    pushFeed(state, `${scorer} mencetak gol!`);
  } else {
    const og = state.ball.lastTouchPlayer;
    const ogName = og && og.team === team
      ? og.name
      : (og ? `${og.name} (bd)` : 'Gol bunuh diri');
    state.goalScorer = ogName;
    state.goalEvents.push({ name: ogName, team, elapsed: MATCH_SECONDS - state.clock });
    if (og && og.team === team) {
      state.scorers.push(ogName);
      pushFeed(state, `${ogName} mencetak gol!`);
    } else {
      pushFeed(state, `${ogName} — gol bunuh diri!`);
    }
  }
  state.goalBanner = 2.2;
  state.celebrate = 1.5;
  state.crowd = 1;
  state.events.push(EVENT_GOAL);
  const cx = team === TEAM_HOME ? RIGHT_GOAL_X - 60 : LEFT_GOAL_X + 60;
  for (let i = 0; i < 90; i++) {
    state.confetti.push({
      x: cx + (state.random ? state.random.range(-90, 90) : 0),
      y: CENTRE.y + (state.random ? state.random.range(-120, 120) : 0),
      vx: state.random ? state.random.range(-90, 90) : 0,
      vy: state.random ? state.random.range(-160, -30) : -80,
      colour: ['#fbbf24', '#f472b6', '#60a5fa', '#f8fafc', '#e5484d'][(i * 7) % 5],
      life: state.random ? state.random.range(0.9, 1.8) : 1.2,
    });
  }
}

// Kiper yang kebobolan TERGELETAK di dalam gawang selama selebrasi
// (8 Des 2026, ref-3 Hadi) — dibangkitkan lagi saat selebrasi habis
// (updateWorld). HARUS dipanggil SESUDAH resetPositions, karena
// resetPositions mematikan lying semua pemain.
function layDownConcededGk(state, conceded) {
  const gk = state.players.find((p) => p.team === conceded && p.role === 'GK');
  if (gk) gk.lying = true;
}

// Tekel dengan TKL (tekel): peluang berhasil 0,55 + TKL/250 (TKL 92 ->
// 92%, TKL 50 -> 75%). Gagal = tekel meleset (cooldown tetap jalan, bola
// tidak berpindah). Dipakai kiper + AI + pemain yang dikendalikan.
export function tryTackle(state, p) {
  const carrier = state.ball.owner;
  if (!carrier || carrier.team === p.team || p.tackleCd > 0 || carrier.receiveCd > 0) return false;
  // STUMBLE (v12, stepover): pemain yang kena gocekan tidak bisa tekel
  // selama jendela stumble-nya masih berjalan.
  if (p.stumble > 0) return false;
  if (dist(p, carrier) >= PLAYER.tackleRange) return false;
  p.tackleCd = PLAYER.tackleCooldown;
  const tkl = p.stats?.tkl ?? 70;
  const roll = state.random ? state.random.next() : Math.random();
  if (roll >= 0.55 + tkl / 250) return false;
  state.ball.owner = p;
  state.ball.receiver = null;
  state.ball.passer = null;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.lastTouch = p.team;
  state.ball.lastTouchPlayer = p;
  p.receiveCd = 0.25;
  state.stats.tackles += 1;
  teamStats(state, p.team).tackles += 1;
  pushFeed(state, `Tekel bersih oleh ${p.name}`);
  if (p.team === state.userTeam) setControlled(state, p);
  return true;
}

// ---- STEPOVER (v12, tap C): gocekan cepat ------------------------------
// Pemain yang dikontrol (harus membawa bola) melakukan sidestep; bek
// lawan TERDEKAT dalam radius kecil kena stumble (tidak bisa tekel
// ~0,5 detik). Cooldown ~2 detik + biaya stamina kecil, jadi tidak bisa
// spam. Tanpa bek di dekatnya, animasi tetap tampil tanpa efek.
// AI TIDAK memakai stepover — AI hanya merasakan stumble-nya.
export function tryStepover(state) {
  const p = state.controlled;
  if (!p) return false;
  if (state.ball.owner !== p) return false;
  if (p.stepoverCd > 0) return false;
  p.stepoverCd = SKILLS.stepoverCooldown;
  p.stepoverT = SKILLS.stepoverDuration;
  p.stamina = Math.max(0, (p.stamina ?? STAMINA.max) - SKILLS.stepoverStamina);
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(p, q);
    if (d < SKILLS.stepoverRadius && d < bestD) { bestD = d; best = q; }
  }
  if (best) best.stumble = SKILLS.stepoverStumble;
  return true;
}

function goalKick(state, defendingTeam) {
  // Behind the goal without a goal is a goal kick: the ball restarts at
  // the defending keeper's feet, no rebound pinball.
  const keeper = state.players.find((p) => p.team === defendingTeam && p.role === 'GK');
  const gx = defendingTeam === TEAM_HOME ? LEFT_GOAL_X : RIGHT_GOAL_X;
  const dir = defendingTeam === TEAM_HOME ? 1 : -1;
  keeper.x = gx + dir * 40;
  keeper.y = CENTRE.y;
  keeper.vx = 0; keeper.vy = 0;
  state.ball.x = keeper.x + dir * 30;
  state.ball.y = keeper.y;
  state.ball.z = 0; state.ball.vz = 0; state.ball.vx = 0; state.ball.vy = 0;
  state.ball.owner = keeper;
  state.ball.receiver = null;
  state.ball.passer = null;
  state.ball.shooter = null;
  state.ball.trail = [];
  state.ball.lastTouch = defendingTeam;
  state.ball.lastTouchPlayer = keeper;
  keeper.receiveCd = 0.25;
  if (defendingTeam === state.userTeam) setControlled(state, keeper);
}

function updateBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.fx * PLAYER.dribbleOffset;
    b.y = o.y + o.fy * PLAYER.dribbleOffset;
    b.z = 0;
    b.trail.length = 0;
    return;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z > 0) {
    b.vz -= 520 * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }
  b.vx *= BALL.friction;
  b.vy *= BALL.friction;
  b.trail.push({ x: b.x, y: b.y });
  if (b.trail.length > BALL.trailLength) b.trail.shift();
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > BALL.maxSpeed) {
    b.vx = (b.vx / speed) * BALL.maxSpeed;
    b.vy = (b.vy / speed) * BALL.maxSpeed;
  }
  // Top and bottom walls bounce.
  if (b.y < PITCH.y + BALL.radius) { b.y = PITCH.y + BALL.radius; b.vy = Math.abs(b.vy) * 0.6; }
  if (b.y > PITCH.y + PITCH.h - BALL.radius) { b.y = PITCH.y + PITCH.h - BALL.radius; b.vy = -Math.abs(b.vy) * 0.6; }
  // Goalkeeper save: a fast ball at the keeper's hands is caught, not scored.
  // FIXER TUNING 8 Des 2026 (satu putaran): jangkauan tangkapan diperbesar
  // 26 -> 48 dan ambang kecepatan 420 -> 240. Diagnosis holdout: gol match
  // bukan dari tembakan bersih (lab: kiper hampir sempurna, 0-10%) melainkan
  // dari scramble + tembakan jarak sangat dekat menyusur garis gawang, yang
  // lewat 30-40px dari kiper karena lag pelacakan posisi y. Radius 48
  // memaafkan lag itu; tembakan melambung (z >= 30) tetap tidak tertangkap.
  if (speed > 240) {
    for (const p of state.players) {
      if (p.role === 'GK' && dist(p, b) < 48 && b.z < 30) {
        b.owner = p;
        b.receiver = null;
        b.passer = null;
        b.shooter = null; // tangkapan mengakhiri tembakan (atribusi gol)
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        b.lastTouch = p.team;
        b.lastTouchPlayer = p;
        p.receiveCd = 0.25;
        if (p.team === state.userTeam) setControlled(state, p);
        return;
      }
    }
  }
  // Goal lines: inside the mouth and under the bar is a goal; anything else
  // crossing the line is a goal kick, never a rebound off the back wall.
  const inMouth = b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom;
  if (b.x < LEFT_GOAL_X + BALL.radius) {
    if (inMouth && b.z < CROSSBAR) { awardGoal(state, TEAM_AWAY); resetPositions(state, TEAM_HOME); layDownConcededGk(state, TEAM_HOME); return; }
    goalKick(state, TEAM_HOME);
    return;
  }
  if (b.x > RIGHT_GOAL_X - BALL.radius) {
    if (inMouth && b.z < CROSSBAR) { awardGoal(state, TEAM_HOME); resetPositions(state, TEAM_AWAY); layDownConcededGk(state, TEAM_AWAY); return; }
    goalKick(state, TEAM_AWAY);
    return;
  }
  // Loose ball: the nearest player of the receiving side collects it.
  // The passer cannot re-collect their own pass while the ball is still
  // at their feet (it starts 28px away, inside the collect radius).
  if (speed < 420 || b.receiver) {
    for (const p of state.players) {
      if (b.passer === p && dist(p, b) < 70) continue;
      if (dist(p, b) < PLAYER.radius + BALL.radius + 4 && b.z < 20) {
        if (b.receiver && p !== b.receiver && dist(p, b) > dist(b.receiver, b) + 26) continue;
        b.owner = p;
        b.receiver = null;
        b.passer = null;
        b.shooter = null; // bola dikuasai ulang: tembakan lama berakhir
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        b.lastTouch = p.team;
        b.lastTouchPlayer = p;
        p.receiveCd = 0.25;
        if (p.team === state.userTeam) setControlled(state, p);
        break;
      }
    }
  }
}

function staminaFactor(p) {
  return p.exhausted ? STAMINA.slowFactor : 1;
}

// CPT (cepat): pemain cepat berlari lebih kencang. CPT 94 -> x1,22;
// CPT 60 -> x1,05; CPT 40 -> x0,95.
function cptFactor(p) {
  return 0.75 + (p.stats?.cpt ?? 70) / 200;
}

function updateStamina(p, dt, drainMult = 1) {
  // Sprint menguras, selain itu pulih. Kehabisan = melambat sampai pulih.
  // drainMult dari PRESSING tim (Ketat = 1,8x — pressing agresif bikin
  // stamina cepat habis; Santai = 0,8x).
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > STAMINA.sprintSpeed) p.stamina -= STAMINA.drain * drainMult * dt;
  else p.stamina += STAMINA.regen * dt;
  p.stamina = Math.max(0, Math.min(STAMINA.max, p.stamina));
  if (p.stamina <= 0) p.exhausted = true;
  else if (p.stamina >= STAMINA.recoverAt) p.exhausted = false;
}

function steer(p, tx, ty, maxSpeed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8; p.vy *= 0.8;
    return;
  }
  const sp = Math.min(maxSpeed * cptFactor(p) * staminaFactor(p), d * 4);
  p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 8);
  p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 8);
  if (Math.hypot(p.vx, p.vy) > 12) {
    p.fx = p.vx / Math.hypot(p.vx, p.vy);
    p.fy = p.vy / Math.hypot(p.vx, p.vy);
  }
}

function updateAi(state, dt) {
  const b = state.ball;
  for (const p of state.players) {
    if (p.controlled) continue;
    const ownGoalX = p.team === TEAM_HOME ? LEFT_GOAL_X : RIGHT_GOAL_X;
    const attackDir = p.team === TEAM_HOME ? 1 : -1;
    if (b.owner === p) {
      // AI carrier: dribble at the goal, pass when pressed, shoot in range.
      if (p.role === 'GK') {
        passBall(state);
        continue;
      }
      const goalX = p.team === TEAM_HOME ? RIGHT_GOAL_X : LEFT_GOAL_X;
      steer(p, goalX - attackDir * 60, CENTRE.y + (p.y - CENTRE.y) * 0.4, AI.supportSpeed, dt);
      const dGoal = Math.hypot(goalX - p.x, CENTRE.y - p.y);
      let nearestOpp = Infinity;
      for (const q of state.players) {
        if (q.team !== p.team) nearestOpp = Math.min(nearestOpp, dist(p, q));
      }
      if (dGoal < 300) {
        if (state.random.next() < dt * 1.4) shootBall(state);
      } else if (nearestOpp < 30 && state.random.next() < dt * 1.5) {
        passBall(state);
      }
      continue;
    }
    if (p.role === 'GK') {
      const ballSpeed = Math.hypot(b.vx, b.vy);
      const shotComing = !b.owner && ballSpeed > 380 && ((attackDir === 1 && b.vx < 0) || (attackDir === -1 && b.vx > 0));
      if (b.owner && b.owner.team !== p.team && dist(p, b.owner) < 55) {
        // Rush out: close the carrier down instead of waiting on the line.
        steer(p, b.owner.x, b.owner.y, AI.keeperDive, dt);
      } else if (shotComing) {
        const t = (ownGoalX - b.x) / (b.vx || 1);
        const interceptY = b.y + b.vy * Math.max(0, t) + (b.gkError || 0);
        steer(p, ownGoalX + attackDir * 26, Math.max(GOAL.mouthTop - 30, Math.min(GOAL.mouthBottom + 30, interceptY)), AI.keeperDive, dt);
      } else {
        const gy = Math.max(GOAL.mouthTop - 20, Math.min(GOAL.mouthBottom + 20, b.y));
        steer(p, ownGoalX + attackDir * 26, gy, AI.keeperSpeed, dt);
      }
      // The keeper tackles like any defender: a carrier dribbling past
      // the line must be stopped, not watched.
      tryTackle(state, p);
      continue;
    }
    const shift = (b.x - CENTRE.x) * 0.32;
    let tx = p.homeX + shift;
    let ty = p.homeY + (b.y - CENTRE.y) * 0.22;
    let speed = AI.supportSpeed;
    // PRESSING tim: Ketat = pressing lebih kencang, Santai = lebih pelan.
    const pressSpeed = AI.pressSpeed * (state.pressing[p.team.key] === 'ketat' ? 1.15 : state.pressing[p.team.key] === 'santai' ? 0.85 : 1);
    const presser = nearestFreeToBall(state, p.team);
    let chasing = false;
    if (b.owner && b.owner.team !== p.team && presser === p) {
      // Press the carrier.
      tx = b.x; ty = b.y; speed = pressSpeed; chasing = true;
    } else if (b.owner && b.owner.team === p.team && p.role === 'FW') {
      // Penyerang tim yang menguasai bola maju mencari ruang.
      tx = p.homeX + shift + attackDir * 90;
      ty = p.homeY + (b.y - CENTRE.y) * 0.3;
    } else if (!b.owner && nearestFreeToBall(state, p.team) === p) {
      tx = b.x; ty = b.y; speed = pressSpeed; chasing = true;
    }
    // MENTALITAS tim: Bertahan menarik pemain ke belakang (ke gawang
    // sendiri), Menyerang mendorong maju — kecuali saat sedang pressing
    // (mengejar bola). Kiper tidak kena (cabang GK terpisah di atas).
    if (!chasing) {
      const ment = state.mentality[p.team.key];
      tx += attackDir * (ment === 'menyerang' ? 70 : ment === 'bertahan' ? -60 : 0);
    }
    steer(p, tx, ty, speed, dt);
    // Tackle: close to the carrier and ready (not during first-touch grace).
    tryTackle(state, p);
  }
}

function updateControlled(state, input, dt) {
  const p = state.controlled;
  if (!p) return;
  const axis = input.axis();
  let speed = PLAYER.walkSpeed * staminaFactor(p) * cptFactor(p);
  // SPRINT BURST (v12): tahan Shift = lari ~1,4x lebih cepat. Hanya
  // pemain yang dikontrol (fungsi ini tidak pernah dipakai AI).
  if (input.isHeld && input.isHeld('burst')) speed *= SKILLS.burstSpeed;
  if (state.ball.owner === p) speed *= 0.88;
  const len = Math.hypot(axis.x, axis.y) || 1;
  const tx = (axis.x / len) * speed;
  const ty = (axis.y / len) * speed;
  p.vx += (tx - p.vx) * Math.min(1, dt * 10);
  p.vy += (ty - p.vy) * Math.min(1, dt * 10);
  if (axis.x !== 0 || axis.y !== 0) {
    p.fx = axis.x / len;
    p.fy = axis.y / len;
  }
  // Proximity tackle: the controlled player wins the ball like any AI
  // player when close to the carrier (same range, cooldown and TKL roll).
  tryTackle(state, p);
  // Switch control to the USER team's player nearest a loose ball.
  if (!state.ball.owner || state.ball.owner.team !== state.userTeam) {
    const near = nearestToBall(state, state.userTeam);
    if (near && near !== p) setControlled(state, near);
  }
}

export function updateWorld(state, input, dt, sound) {
  state.events.length = 0;
  if (state.celebrate > 0) {
    state.celebrate -= dt;
    if (state.celebrate <= 0) for (const p of state.players) p.lying = false;
    state.goalBanner = Math.max(0, state.goalBanner - dt);
    for (const c of state.confetti) {
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.life -= dt;
    }
    state.confetti = state.confetti.filter((c) => c.life > 0);
    state.crowd = Math.max(0.4, state.crowd - dt * 0.25);
    return;
  }
  state.goalBanner = Math.max(0, state.goalBanner - dt);
  state.crowd = Math.max(0.25, state.crowd - dt * 0.08);
  for (const p of state.players) {
    p.shootCd = Math.max(0, p.shootCd - dt);
    p.passCd = Math.max(0, p.passCd - dt);
    p.receiveCd = Math.max(0, p.receiveCd - dt);
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    p.stumble = Math.max(0, (p.stumble ?? 0) - dt);
    p.stepoverCd = Math.max(0, (p.stepoverCd ?? 0) - dt);
    p.stepoverT = Math.max(0, (p.stepoverT ?? 0) - dt);
  }
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.screen = 'over';
    state.events.push(EVENT_OVER);
    if (sound) sound.whistle(true);
    return;
  }
  updateControlled(state, input, dt);
  updateAi(state, dt);
  for (const p of state.players) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    clampToPitch(p);
    // PRESSING tim menentukan seberapa cepat stamina terkuras saat sprint.
    const press = state.pressing[p.team.key];
    let drainMult = press === 'ketat' ? 1.8 : press === 'santai' ? 0.8 : 1;
    // SPRINT BURST (v12): pemain yang dikontrol + tahan Shift = drain 2x.
    if (p === state.controlled && input.isHeld && input.isHeld('burst')) drainMult *= SKILLS.burstDrain;
    updateStamina(p, dt, drainMult);
  }
  const beforeGoals = state.stats.goals;
  updateBall(state, dt);
  // POWER BAR (v12): akumulasi charge / eksekusi saat lepas / batal saat
  // bola berpindah tangan — diproses di akhir langkah, sesudah updateBall.
  updateCharge(state, input, dt, sound);
  // Penguasaan bola (8 Des 2026 — statistik full-time): tiap tick dicatat
  // ke tim yang membawa bola, atau tim terakhir yang menyentuhnya saat bola
  // lepas/rebound. Hanya dicatat, tidak mengubah AI atau keseimbangan.
  const possTeam = state.ball.owner ? state.ball.owner.team : state.ball.lastTouch;
  if (possTeam) teamStats(state, possTeam).possession += dt;
  if (state.stats.goals > beforeGoals && sound) {
    sound.cheer();
    sound.whistle(false);
  }
  for (const c of state.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0);
}

export function startMatch(state) {
  state.screen = 'play';
  state.clock = MATCH_SECONDS;
  state.score.home = 0;
  state.score.away = 0;
  state.stats.passes = 0;
  state.stats.shots = 0;
  state.stats.tackles = 0;
  state.stats.goals = 0;
  for (const k of ['home', 'away']) {
    state.statsTeam[k].passes = 0;
    state.statsTeam[k].shots = 0;
    state.statsTeam[k].tackles = 0;
    state.statsTeam[k].goals = 0;
    state.statsTeam[k].possession = 0;
  }
  state.goalBanner = 0;
  state.goalScorer = null;
  state.scorers = [];
  state.goalEvents = [];
  state.celebrate = 0;
  state.confetti = [];
  state.crowd = 0.25;
  state.feed = [];
  pushFeed(state, 'Kick-off! Pertandingan dimulai');
  // Kick-off oleh tim yang dipilih pemain.
  resetPositions(state, state.userTeam);
}
