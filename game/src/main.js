// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between six screens:
// title, select-team, select-formation, play, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=match|select|formation|fulltime
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, FORMATIONS, MENTALITIES, PRESSINGS, SQUADS, STEP, TEAM_AWAY, TEAM_HOME } from './config.js';
import { createRandom } from './random.js';
import { createWorld, passBall, shootBall, startMatch, swapIntoSlot, updateWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, manageLayout, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SELECT_FORMATION, SCREEN_SELECT_TEAM, SCREEN_TITLE, SELECT_LAYOUT } from './render.js';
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
      if (input.wasPressed(ACTION_CONFIRM)) {
        sound.unlock();
        state.screen = SCREEN_SELECT_TEAM;
        setStatus('Pilih tim.');
      }
    } else if (state.screen === SCREEN_SELECT_TEAM) {
      // Kiri/kanan (atau klik kartu) pilih tim; Enter / LANJUT ke formasi.
      if (input.wasPressed('left') || input.wasPressed('right')) {
        state.selectTeam = 1 - state.selectTeam;
        state.userTeam = state.selectTeam === 0 ? TEAM_HOME : TEAM_AWAY;
        sound.unlock();
      }
      const ptr = input.pointer();
      if (ptr) {
        const hit = SELECT_LAYOUT.teamCards.findIndex((c) => inRect(ptr, c));
        if (hit >= 0) {
          state.selectTeam = hit;
          state.userTeam = hit === 0 ? TEAM_HOME : TEAM_AWAY;
          sound.unlock();
        } else if (inRect(ptr, SELECT_LAYOUT.nextBtn)) {
          enterFormation(state);
        }
      } else if (input.wasPressed(ACTION_CONFIRM)) {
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
        state.screen = SCREEN_PAUSED;
        setStatus('Jeda.');
      } else {
        if (input.wasPressed(ACTION_PASS) && state.ball.owner && state.ball.owner.team === state.userTeam) {
          if (passBall(state)) sound.pass();
        }
        if (input.wasPressed(ACTION_SHOOT) && state.ball.owner && state.ball.owner.team === state.userTeam) {
          if (shootBall(state)) sound.kick(0.7);
        }
        let acc = elapsed;
        while (acc >= STEP) {
          updateWorld(state, input, STEP, sound);
          acc -= STEP;
          if (state.screen !== SCREEN_PLAY) break;
        }
        if (state.events.includes(EVENT_OVER)) {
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
