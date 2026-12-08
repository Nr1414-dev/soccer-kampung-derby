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
  p.stamina = 100;
  return p;
}

function stageCommon(state, home, away, clock) {
  state.score.home = home;
  state.score.away = away;
  state.clock = clock;
  state.screen = SCREEN_PLAY;
  state.goalBanner = 0;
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
    stageCommon(state, 1, 0, 72);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y + 20, 1, 0);
    setPlayer(state, TEAM_HOME, 2, 700, 260, 1, 0);
    setPlayer(state, TEAM_HOME, 3, 640, 520, 1, 0);
    setPlayer(state, TEAM_HOME, 9, 980, 250, 1, -0.2);
    const hero = setPlayer(state, TEAM_HOME, 10, 860, 400, 1, -0.35);
    hero.stamina = 62;
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 30, CENTRE.y - 30, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, 900, 300, -1, 0.3);
    setPlayer(state, TEAM_AWAY, 3, 830, 520, -1, -0.2);
    setPlayer(state, TEAM_AWAY, 9, 620, 300, -1, 0.2);
    setPlayer(state, TEAM_AWAY, 10, 560, 470, -1, 0);
    // Ball mid-pass from the hero toward the striker, with a trail.
    state.ball.receiver = state.players.find((p) => p.team === TEAM_HOME && p.num === 9);
    state.ball.x = 920; state.ball.y = 340;
    state.ball.vx = 420; state.ball.vy = -190;
    state.ball.trail = [
      { x: 862, y: 398 }, { x: 876, y: 386 }, { x: 890, y: 374 },
      { x: 902, y: 362 }, { x: 912, y: 351 },
    ];
    state.controlled = hero; hero.controlled = true;
    state.stats.passes = 7; state.stats.shots = 3; state.stats.tackles = 5;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'goal') {
    stageCommon(state, 2, 0, 48);
    setPlayer(state, TEAM_HOME, 1, PITCH.x + 30, CENTRE.y, 1, 0);
    setPlayer(state, TEAM_HOME, 2, 700, 280, 1, 0);
    setPlayer(state, TEAM_HOME, 3, 660, 500, 1, 0);
    setPlayer(state, TEAM_HOME, 9, 1080, 300, 1, 0);
    const hero = setPlayer(state, TEAM_HOME, 10, 1050, 380, 1, -0.3);
    hero.stamina = 74;
    setPlayer(state, TEAM_AWAY, 1, PITCH.x + PITCH.w - 60, CENTRE.y + 40, -1, 0);
    setPlayer(state, TEAM_AWAY, 2, 950, 260, -1, 0);
    setPlayer(state, TEAM_AWAY, 3, 900, 500, -1, 0);
    setPlayer(state, TEAM_AWAY, 9, 640, 320, -1, 0);
    setPlayer(state, TEAM_AWAY, 10, 580, 460, -1, 0);
    state.ball.x = PITCH.x + PITCH.w - 40; state.ball.y = CENTRE.y - 10;
    state.ball.vx = 120; state.ball.vy = -40;
    state.ball.trail = [{ x: 1120, y: 380 }, { x: 1140, y: 372 }, { x: 1155, y: 366 }];
    state.goalTeam = TEAM_HOME;
    state.goalBanner = 2.2;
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
    state.stats.passes = 11; state.stats.shots = 6; state.stats.tackles = 8;
    return { screen: SCREEN_PLAY, best: state.best };
  }
  if (name === 'fulltime') {
    stageCommon(state, 2, 1, 0);
    state.screen = SCREEN_OVER;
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
