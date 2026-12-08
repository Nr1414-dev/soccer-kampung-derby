// Screenshot staging: each shot sets the world to one exact, deterministic
// scene, so the screenshots are real renders of this game's own code.
// Shots: match (cover), kickoff, goal, fulltime.
import { PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

function setPlayer(state, team, num, x, y, fx, fy) {
  const p = state.players.find((q) => q.team === team && q.num === num);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  p.fx = fx; p.fy = fy;
  p.celebrate = false; p.lying = false;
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
  state.celebrate = 0;
  state.confetti = [];
  state.crowd = 0.3;
  state.stats.passes = 3;
  state.stats.shots = 2;
  state.stats.tackles = 4;
  state.stats.goals = home + away;
  for (const p of state.players) p.controlled = false;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.shooter = null;
  state.ball.trail = [];
  state.ball.z = 0; state.ball.vz = 0;
}

export function stageShot(name, state) {
  if (name === 'kickoff') {
    stageCommon(state, 0, 0, 120);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0);
    setPlayer(state, TEAM_HOME, 2, CENTRE.x - 260, CENTRE.y - 150, 1, 0);
    setPlayer(state, TEAM_HOME, 3, CENTRE.x - 260, CENTRE.y + 150, 1, 0);
    setPlayer(state, TEAM_HOME, 9, CENTRE.x + 120, CENTRE.y - 90, 1, 0);
    const kicker = setPlayer(state, TEAM_HOME, 10, CENTRE.x - 24, CENTRE.y + 10, 1, 0);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, CENTRE.x + 260, CENTRE.y - 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 3, CENTRE.x + 260, CENTRE.y + 150, -1, 0);
    setPlayer(state, TEAM_AWAY, 9, CENTRE.x - 120, CENTRE.y - 90, -1, 0);
    setPlayer(state, TEAM_AWAY, 10, CENTRE.x - 120, CENTRE.y + 90, -1, 0);
    state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = kicker;
    state.controlled = kicker; kicker.controlled = true;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'match') {
    // COVER: momen gol Harimau yang di-freeze — banner GOOOL!, confetti,
    // bola di dalam gawang, pencetak gol tangan ke atas, kiper terjatuh.
    stageCommon(state, 1, 0, 83);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y + 20, 1, 0);
    setPlayer(state, TEAM_HOME, 2, 700, 260, 1, 0);
    setPlayer(state, TEAM_HOME, 3, 640, 520, 1, 0);
    setPlayer(state, TEAM_HOME, 9, 980, 250, 1, -0.2);
    const hero = setPlayer(state, TEAM_HOME, 10, 1100, 400, -1, -0.3);
    hero.celebrate = true;
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 70, CENTRE.y + 40, -1, 0).lying = true;
    setPlayer(state, TEAM_AWAY, 2, 900, 300, -1, 0.3);
    setPlayer(state, TEAM_AWAY, 3, 830, 520, -1, -0.2);
    setPlayer(state, TEAM_AWAY, 9, 620, 300, -1, 0.2);
    setPlayer(state, TEAM_AWAY, 10, 560, 470, -1, 0);
    // Bola di dalam gawang kanan, baru saja melewati garis.
    state.ball.x = PITCH.x + PITCH.w - 16; state.ball.y = CENTRE.y - 12; state.ball.z = 0;
    state.ball.vx = 90; state.ball.vy = -30; state.ball.vz = 0;
    state.ball.trail = [
      { x: 1060, y: 380 }, { x: 1090, y: 372 }, { x: 1118, y: 362 },
      { x: 1140, y: 354 }, { x: 1158, y: 350 },
    ];
    state.goalTeam = TEAM_HOME;
    state.goalBanner = 2.2;
    state.goalScorer = 'Budi';
    state.scorers = ['Budi'];
    state.crowd = 1;
    state.confetti = [];
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x: 1000 + ((i * 37) % 260),
        y: 240 + ((i * 53) % 160),
        vx: ((i * 29) % 80) - 40,
        vy: -40 - ((i * 13) % 60),
        colour: ['#fbbf24', '#f472b6', '#60a5fa', '#f8fafc', '#e5484d'][i % 5],
        life: 1.5,
      });
    }
    state.controlled = hero; hero.controlled = true;
    state.stats.passes = 7; state.stats.shots = 3; state.stats.tackles = 5;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'goal') {
    // Varian kedua: gol BALASAN Elang di gawang kiri — bukan duplikat cover.
    // Skor 1-1, jam 00:35, pencetak gol biru merayakan, kiper Harimau jatuh.
    stageCommon(state, 1, 1, 35);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 70, CENTRE.y - 30, 1, 0).lying = true;
    setPlayer(state, TEAM_HOME, 2, 420, 280, 1, 0);
    setPlayer(state, TEAM_HOME, 3, 480, 500, 1, 0);
    setPlayer(state, TEAM_HOME, 9, 700, 300, 1, 0);
    setPlayer(state, TEAM_HOME, 10, 760, 430, 1, 0);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, 380, 260, -1, 0);
    setPlayer(state, TEAM_AWAY, 3, 460, 520, -1, 0);
    const scorer = setPlayer(state, TEAM_AWAY, 9, 190, 330, 1, 0.3);
    scorer.celebrate = true;
    setPlayer(state, TEAM_AWAY, 10, 560, 460, -1, 0);
    state.ball.x = PITCH.x + 16; state.ball.y = CENTRE.y + 8; state.ball.z = 0;
    state.ball.vx = -90; state.ball.vy = 30; state.ball.vz = 0;
    state.ball.trail = [{ x: 220, y: 380 }, { x: 190, y: 372 }, { x: 165, y: 366 }];
    state.goalTeam = TEAM_AWAY;
    state.goalBanner = 2.2;
    state.goalScorer = 'Fajar';
    state.scorers = ['Fajar'];
    state.crowd = 1;
    state.confetti = [];
    for (let i = 0; i < 90; i++) {
      state.confetti.push({
        x: 20 + ((i * 37) % 260),
        y: 240 + ((i * 53) % 160),
        vx: ((i * 29) % 80) - 40,
        vy: -40 - ((i * 13) % 60),
        colour: ['#fbbf24', '#f472b6', '#60a5fa', '#f8fafc', '#3b82f6'][i % 5],
        life: 1.5,
      });
    }
    state.controlled = scorer; scorer.controlled = true;
    state.stats.passes = 11; state.stats.shots = 6; state.stats.tackles = 8;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'fulltime') {
    stageCommon(state, 2, 1, 0);
    state.screen = SCREEN_OVER;
    state.scorers = ['Budi', 'Eko'];
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0);
    setPlayer(state, TEAM_HOME, 2, 700, 280, 1, 0);
    setPlayer(state, TEAM_HOME, 3, 660, 500, 1, 0);
    setPlayer(state, TEAM_HOME, 9, 980, 300, 1, 0);
    setPlayer(state, TEAM_HOME, 10, 900, 420, 1, 0);
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, 800, 300, -1, 0);
    setPlayer(state, TEAM_AWAY, 3, 760, 500, -1, 0);
    setPlayer(state, TEAM_AWAY, 9, 600, 320, -1, 0);
    setPlayer(state, TEAM_AWAY, 10, 560, 460, -1, 0);
    state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.stats.passes = 14; state.stats.shots = 8; state.stats.tackles = 11;
    return { screen: SCREEN_OVER, best: state.best };
  }
  return { screen: state.screen, best: state.best };
}
