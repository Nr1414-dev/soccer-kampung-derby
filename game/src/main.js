// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=match|kickoff|goal|fulltime (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, passBall, shootBall, startMatch, updateWorld, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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
        sound.whistle(false);
        startMatch(state);
        setStatus('Pertandingan dimulai: Harimau melawan Elang.');
      }
    } else if (state.screen === SCREEN_PLAY) {
      if (input.wasPressed(ACTION_PAUSE)) {
        state.screen = SCREEN_PAUSED;
        setStatus('Jeda.');
      } else {
        if (input.wasPressed(ACTION_PASS) && state.ball.owner && state.ball.owner.team.name === 'HARIMAU') {
          if (passBall(state)) sound.pass();
        }
        if (input.wasPressed(ACTION_SHOOT) && state.ball.owner && state.ball.owner.team.name === 'HARIMAU') {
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
          setStatus(`Full time: Harimau ${state.score.home}, Elang ${state.score.away}.`);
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
        setStatus('Pertandingan dimulai: Harimau melawan Elang.');
      }
    }
    renderer.draw(state, time);
    input.endFrame();
  }
  requestAnimationFrame(frame);
}
