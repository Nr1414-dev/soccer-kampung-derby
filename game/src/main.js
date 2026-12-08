// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, select-formation, play, paused and full time. (8 Des 2026 15:09
// WIB, perintah Hadi: layar pilih tim DIHAPUS — di gambar rekomendasi tidak
// ada pilih tim; user selalu Harimau, judul langsung ke Atur Tim.)
//
// ?seed=N fixes the random pattern. ?shot=match|title|formation|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, FORMATIONS, MENTALITIES, PRESSINGS, SQUADS, STEP, TEAM_AWAY, TEAM_HOME } from './config.js';
import { createRandom } from './random.js';
import { createWorld, beginCharge, cancelCharge, startMatch, swapIntoSlot, tryStepover, updateWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, ACTION_STEPOVER, createInput } from './input.js';
import { createRenderer, manageLayout, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT_FORMATION, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, state);
  state.best = readBest();
  let painted = 0;
  function paint() {
    renderer.draw(state, 0.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

function inRect(p, r) {
  return p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function enterFormation(state) {
  // Masuk layar ATUR TIM: posisi + pemain default terpilih = Budi (slot 4),
  // seperti referensi Hadi.
  state.screen = SCREEN_SELECT_FORMATION;
  state.manageSlot = 4;
  state.managePlayer = state.starters[state.userTeam.key][4];
  setStatus('Atur tim.');
}

function teamNames(state) {
  const user = state.userTeam;
  const opp = user === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
  return { user, opp };
}

function setStatus(text) {
  status.textContent = text;
}

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}

if (shot) {
  resize();
  runShot(shot);
} else {
  state.best = readBest();
  resize();
  window.addEventListener('resize', resize);
  const input = createInput(canvas);
  let last = performance.now();
  let time = 0;
  // v12.1: urutan tombol oper/tembak yang sedang ditahan (yang ditekan
  // lebih dulu menang bila keduanya ditahan bersamaan).
  let heldChargeKeys = [];

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += elapsed;

    if (input.wasPressed(ACTION_MUTE)) {
      state.muted = sound.toggleMute();
    }
    if (input.wasPressed(ACTION_CONFIRM)) sound.unlock();

    if (state.screen === SCREEN_TITLE) {
      // MAIN SEKARANG (klik/Enter) langsung ke ATUR TIM — tidak ada lagi
      // layar pilih tim (dihapus 8 Des 15:09 WIB, perintah Hadi).
      if (input.wasPressed(ACTION_CONFIRM)) {
        sound.unlock();
        enterFormation(state);
      }
    } else if (state.screen === SCREEN_SELECT_FORMATION) {
      // Layar ATUR TIM: ketuk posisi di lapangan lalu ketuk pemain di
      // daftar = tukar (atau sebaliknya); klik tombol formasi / mentalitas
      // / pressing = ubah pilihan; KICK OFF! / Enter = mulai. Atas/bawah
      // tetap ganti formasi.
      const layout = manageLayout(state);
      const hit = (list) => list.findIndex((c) => inRect(ptr, c));
      const pickForm = (i) => {
        state.selectFormation = i;
        state.formations[state.userTeam.key] = FORMATIONS[i].id;
        sound.unlock();
      };
      const kickoff = () => {
        sound.unlock();
        sound.whistle(false);
        startMatch(state);
        const { user, opp } = teamNames(state);
        setStatus(`Pertandingan dimulai: ${user.name} melawan ${opp.name}.`);
      };
      if (input.wasPressed('up')) pickForm((state.selectFormation + FORMATIONS.length - 1) % FORMATIONS.length);
      if (input.wasPressed('down')) pickForm((state.selectFormation + 1) % FORMATIONS.length);
      const ptr = input.pointer();
      if (ptr) {
        const formHit = hit(layout.formationBtns);
        const mentHit = hit(layout.mentalityBtns);
        const pressHit = hit(layout.pressingBtns);
        const spotHit = hit(layout.spots);
        const rowHit = hit(layout.rows);
        if (formHit >= 0) {
          pickForm(formHit);
        } else if (mentHit >= 0) {
          state.mentality[state.userTeam.key] = MENTALITIES[mentHit].id;
          sound.unlock();
        } else if (pressHit >= 0) {
          state.pressing[state.userTeam.key] = PRESSINGS[pressHit].id;
          sound.unlock();
        } else if (inRect(ptr, layout.kickoffBtn)) {
          kickoff();
        } else if (spotHit >= 0) {
          state.manageSlot = spotHit;
          // Bila pemain sudah dipilih di daftar, langsung tempatkan.
          if (state.managePlayer != null) swapIntoSlot(state, state.userTeam.key, spotHit, state.managePlayer);
          sound.unlock();
        } else if (rowHit >= 0) {
          const member = SQUADS[state.userTeam.key][rowHit];
          state.managePlayer = member.num;
          // Bila posisi sudah dipilih di lapangan, langsung tukar.
          if (state.manageSlot != null) swapIntoSlot(state, state.userTeam.key, state.manageSlot, member.num);
          sound.unlock();
        }
      } else if (input.wasPressed(ACTION_CONFIRM)) {
        kickoff();
      }
    } else if (state.screen === SCREEN_PLAY) {
      if (input.wasPressed(ACTION_PAUSE)) {
        // Pause membatalkan charge power yang sedang berjalan (v12).
        cancelCharge(state);
        state.screen = SCREEN_PAUSED;
        setStatus('Jeda.');
      } else {
        // POWER BAR (v12): tekan X/Spasi = mulai mengisi charge, lepas =
        // eksekusi (diurus updateCharge di world.js). Tap cepat = power
        // ~0 = perilaku lama persis. STEPOVER (v12): tap C = gocekan.
        // v12.1: TAHAN tombol sebelum dapat bola — tiap frame, selama
        // tombol ditahan dan belum ada charge aktif, begitu pemain yang
        // dikontrol mendapatkan bola charge langsung mulai. beginCharge
        // sendiri memeriksa bola di kaki pemain yang dikontrol (bukan
        // sekadar tim user). Yang ditekan lebih dulu menang bila kedua
        // tombol ditahan bersamaan. wasPressed menangkap tap yang
        // tekan-lepasnya terjadi di antara dua frame; isHeld menangkap
        // tombol yang sudah ditahan sebelum masuk layar match (misalnya
        // ditahan saat jeda). Hapus dari daftar HANYA sesudah percobaan
        // beginCharge frame ini, supaya tap cepat tetap sempat memulai
        // charge sebelum tombolnya tercatat lepas.
        for (const [action, key] of [[ACTION_PASS, 'pass'], [ACTION_SHOOT, 'shoot']]) {
          if ((input.wasPressed(action) || input.isHeld(action)) && !heldChargeKeys.includes(key)) {
            heldChargeKeys.push(key);
          }
        }
        if (!state.charge && heldChargeKeys.length > 0) {
          beginCharge(state, heldChargeKeys[0]);
        }
        for (const [action, key] of [[ACTION_PASS, 'pass'], [ACTION_SHOOT, 'shoot']]) {
          if (!input.isHeld(action)) {
            const i = heldChargeKeys.indexOf(key);
            if (i >= 0) heldChargeKeys.splice(i, 1);
          }
        }
        if (input.wasPressed(ACTION_STEPOVER) && state.ball.owner && state.ball.owner.team === state.userTeam) {
          if (tryStepover(state)) sound.pass();
        }
        let acc = elapsed;
        while (acc >= STEP) {
          updateWorld(state, input, STEP, sound);
          acc -= STEP;
          if (state.screen !== SCREEN_PLAY) break;
        }
        if (state.events.includes(EVENT_OVER)) {
          // Match berakhir membatalkan charge yang sedang berjalan (v12).
          cancelCharge(state);
          const margin = state.score.home - state.score.away;
          if (margin > state.best) {
            state.best = margin;
            saveBest(margin);
          }
          const { user, opp } = teamNames(state);
          const userScore = user === TEAM_HOME ? state.score.home : state.score.away;
          const oppScore = user === TEAM_HOME ? state.score.away : state.score.home;
          setStatus(`Full time: ${user.name} ${userScore}, ${opp.name} ${oppScore}.`);
        } else if (state.goalBanner > 0) {
          setStatus(`Gol! ${state.score.home} - ${state.score.away}.`);
        }
      }
    } else if (state.screen === SCREEN_PAUSED) {
      if (input.wasPressed(ACTION_PAUSE) || input.wasPressed(ACTION_CONFIRM)) {
        state.screen = SCREEN_PLAY;
        last = performance.now();
        setStatus('Lanjut.');
      }
    } else if (state.screen === SCREEN_OVER) {
      if (input.wasPressed(ACTION_CONFIRM)) {
        startMatch(state);
        const { user, opp } = teamNames(state);
        setStatus(`Pertandingan dimulai: ${user.name} melawan ${opp.name}.`);
      }
    }
    renderer.draw(state, time);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
