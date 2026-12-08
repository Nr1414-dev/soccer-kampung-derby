// Kampung Derby simulation: 5v5 top-down soccer on a fixed pitch.
// Harimau (red) defends the left goal and attacks right; Elang (blue) the
// reverse. One match lasts MATCH_SECONDS; the clock only runs in play.
import { AI, BALL, GOAL, MATCH_SECONDS, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_GOAL = 'goal';
export const EVENT_OVER = 'over';

const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
const LEFT_GOAL_X = PITCH.x;
const RIGHT_GOAL_X = PITCH.x + PITCH.w;
const CROSSBAR = 26;

function formation(team) {
  const attacking = team === TEAM_HOME ? 1 : -1;
  const gx = team === TEAM_HOME ? LEFT_GOAL_X + 30 : RIGHT_GOAL_X - 30;
  return [
    { role: 'GK', num: 1, x: gx, y: CENTRE.y },
    { role: 'DF', num: 2, x: CENTRE.x - attacking * 260, y: CENTRE.y - 150 },
    { role: 'DF', num: 3, x: CENTRE.x - attacking * 260, y: CENTRE.y + 150 },
    { role: 'FW', num: 9, x: CENTRE.x + attacking * 120, y: CENTRE.y - 90 },
    { role: 'FW', num: 10, x: CENTRE.x + attacking * 120, y: CENTRE.y + 90 },
  ];
}

function makePlayer(team, spot) {
  return {
    team, role: spot.role, num: spot.num,
    x: spot.x, y: spot.y, homeX: spot.x, homeY: spot.y,
    vx: 0, vy: 0, fx: team === TEAM_HOME ? 1 : -1, fy: 0,
    stamina: PLAYER.staminaMax, tackleCd: 0, controlled: false,
  };
}

function resetPositions(state, kickoffTeam) {
  for (const p of state.players) {
    const spots = formation(p.team);
    const spot = spots.find((s) => s.role === p.role && s.num === p.num);
    p.x = spot.x; p.y = spot.y; p.homeX = spot.x; p.homeY = spot.y;
    p.vx = 0; p.vy = 0; p.tackleCd = 0;
    p.fx = p.team === TEAM_HOME ? 1 : -1; p.fy = 0;
  }
  const kicker = state.players.find((p) => p.team === kickoffTeam && p.num === 10);
  state.ball.x = CENTRE.x; state.ball.y = CENTRE.y;
  state.ball.z = 0; state.ball.vz = 0; state.ball.vx = 0; state.ball.vy = 0;
  state.ball.owner = kicker;
  state.ball.receiver = null;
  state.ball.trail = [];
  state.ball.lastTouch = kickoffTeam;
  kicker.x = CENTRE.x - 24; kicker.y = CENTRE.y + 10;
  state.controlled = kicker;
  kicker.controlled = true;
}

export function createWorld(random) {
  const players = [];
  for (const team of [TEAM_HOME, TEAM_AWAY]) {
    for (const spot of formation(team)) players.push(makePlayer(team, spot));
  }
  const state = {
    screen: 'title',
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: CENTRE.x, y: CENTRE.y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, receiver: null, trail: [], lastTouch: TEAM_HOME },
    controlled: null,
    goalBanner: 0,
    goalTeam: null,
    celebrate: 0,
    confetti: [],
    crowd: 0.25,
    stats: { passes: 0, shots: 0, tackles: 0, goals: 0 },
    events: [],
    random,
    muted: false,
    best: 0,
  };
  resetPositions(state, TEAM_HOME);
  return state;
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

function setControlled(state, player) {
  if (state.controlled) state.controlled.controlled = false;
  state.controlled = player;
  if (player) player.controlled = true;
}

export function passBall(state) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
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
  state.ball.vx = (dx / d) * BALL.passSpeed;
  state.ball.vy = (dy / d) * BALL.passSpeed;
  state.ball.owner = null;
  state.ball.receiver = best;
  state.ball.lastTouch = carrier.team;
  state.stats.passes += 1;
  return true;
}

export function shootBall(state) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  if (carrier.stamina < PLAYER.staminaShootCost) return false;
  carrier.stamina -= PLAYER.staminaShootCost;
  const goalX = carrier.team === TEAM_HOME ? RIGHT_GOAL_X : LEFT_GOAL_X;
  const aimY = CENTRE.y + (state.random ? state.random.range(-75, 75) : 0) + carrier.fy * 40;
  const dx = goalX - state.ball.x;
  const dy = aimY - state.ball.y;
  const d = Math.hypot(dx, dy);
  state.ball.vx = (dx / d) * BALL.shootSpeed;
  state.ball.vy = (dy / d) * BALL.shootSpeed;
  state.ball.vz = 210;
  state.ball.owner = null;
  state.ball.receiver = null;
  state.ball.lastTouch = carrier.team;
  state.stats.shots += 1;
  return true;
}

function awardGoal(state, team) {
  if (team === TEAM_HOME) state.score.home += 1;
  else state.score.away += 1;
  state.stats.goals += 1;
  state.goalTeam = team;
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
  if (speed > 420) {
    for (const p of state.players) {
      if (p.role === 'GK' && dist(p, b) < PLAYER.radius + BALL.radius && b.z < 30) {
        b.owner = p;
        b.receiver = null;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        b.lastTouch = p.team;
        if (p.team === TEAM_HOME) setControlled(state, p);
        return;
      }
    }
  }
  // Goal lines: inside the mouth and under the bar is a goal, else it bounces.
  const inMouth = b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom;
  if (b.x < LEFT_GOAL_X + BALL.radius) {
    if (inMouth && b.z < CROSSBAR) { awardGoal(state, TEAM_AWAY); resetPositions(state, TEAM_HOME); return; }
    b.x = LEFT_GOAL_X + BALL.radius; b.vx = Math.abs(b.vx) * 0.6;
  }
  if (b.x > RIGHT_GOAL_X - BALL.radius) {
    if (inMouth && b.z < CROSSBAR) { awardGoal(state, TEAM_HOME); resetPositions(state, TEAM_AWAY); return; }
    b.x = RIGHT_GOAL_X - BALL.radius; b.vx = -Math.abs(b.vx) * 0.6;
  }
  // Loose ball: the nearest player of the receiving side collects it.
  if (speed < 420 || b.receiver) {
    for (const p of state.players) {
      if (dist(p, b) < PLAYER.radius + BALL.radius + 4 && b.z < 20) {
        if (b.receiver && p !== b.receiver && dist(p, b) > dist(b.receiver, b) + 26) continue;
        b.owner = p;
        b.receiver = null;
        b.vx = 0; b.vy = 0; b.vz = 0; b.z = 0;
        b.lastTouch = p.team;
        if (p.team === TEAM_HOME) setControlled(state, p);
        break;
      }
    }
  }
}

function steer(p, tx, ty, maxSpeed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    p.vx *= 0.8; p.vy *= 0.8;
    return;
  }
  const sp = Math.min(maxSpeed, d * 4);
  p.vx += ((dx / d) * sp - p.vx) * Math.min(1, dt * 8);
  p.vy += ((dy / d) * sp - p.vy) * Math.min(1, dt * 8);
  if (Math.hypot(p.vx, p.vy) > 12) {
    p.fx = p.vx / Math.hypot(p.vx, p.vy);
    p.fy = p.vy / Math.hypot(p.vx, p.vy);
  }
}

function updateAi(state, dt) {
  const b = state.ball;
  const homeHas = b.owner && b.owner.team === TEAM_HOME;
  const awayHas = b.owner && b.owner.team === TEAM_AWAY;
  for (const p of state.players) {
    if (p.controlled) continue;
    p.tackleCd = Math.max(0, p.tackleCd - dt);
    const ownGoalX = p.team === TEAM_HOME ? LEFT_GOAL_X : RIGHT_GOAL_X;
    const attackDir = p.team === TEAM_HOME ? 1 : -1;
    if (b.owner === p) {
      // AI carrier: dribble at the goal, pass when pressed, shoot in range.
      if (p.role === 'GK') {
        passBall(state);
        continue;
      }
      const goalX = p.team === TEAM_HOME ? RIGHT_GOAL_X : LEFT_GOAL_X;
      steer(p, goalX - attackDir * 60, CENTRE.y + (p.y - CENTRE.y) * 0.4, AI.pressSpeed, dt);
      const dGoal = Math.hypot(goalX - p.x, CENTRE.y - p.y);
      let nearestOpp = Infinity;
      for (const q of state.players) {
        if (q.team !== p.team) nearestOpp = Math.min(nearestOpp, dist(p, q));
      }
      if (dGoal < 300 && p.stamina > PLAYER.staminaShootCost) {
        if (state.random.next() < dt * 1.4) shootBall(state);
      } else if (nearestOpp < 46) {
        passBall(state);
      }
      continue;
    }
    if (p.role === 'GK') {
      const shotComing = !b.owner && Math.abs(b.vx) > 380 && ((attackDir === 1 && b.vx < 0) || (attackDir === -1 && b.vx > 0));
      if (shotComing) {
        const t = (ownGoalX - b.x) / (b.vx || 1);
        const interceptY = b.y + b.vy * Math.max(0, t);
        steer(p, ownGoalX + attackDir * 26, Math.max(GOAL.mouthTop - 30, Math.min(GOAL.mouthBottom + 30, interceptY)), AI.keeperDive, dt);
      } else {
        const gy = Math.max(GOAL.mouthTop - 20, Math.min(GOAL.mouthBottom + 20, b.y));
        steer(p, ownGoalX + attackDir * 26, gy, AI.keeperSpeed, dt);
      }
      continue;
    }
    const shift = (b.x - CENTRE.x) * 0.32;
    let tx = p.homeX + shift;
    let ty = p.homeY + (b.y - CENTRE.y) * 0.22;
    let speed = AI.supportSpeed;
    const nearestFoe = b.owner && b.owner.team !== p.team ? nearestToBall(state, p.team) : null;
    if (b.owner && b.owner.team !== p.team && nearestFoe === p) {
      // Press the carrier.
      tx = b.x; ty = b.y; speed = AI.pressSpeed;
    } else if (homeHas && p.team === TEAM_HOME && p.role === 'FW') {
      tx = p.homeX + shift + attackDir * 90;
      ty = p.homeY + (b.y - CENTRE.y) * 0.3;
    } else if (awayHas && p.team === TEAM_AWAY && p.role === 'FW') {
      tx = p.homeX + shift + attackDir * 90;
      ty = p.homeY + (b.y - CENTRE.y) * 0.3;
    } else if (!b.owner && nearestToBall(state, p.team) === p) {
      tx = b.x; ty = b.y; speed = AI.pressSpeed;
    }
    steer(p, tx, ty, speed, dt);
    // Tackle: close to the carrier and ready.
    if (b.owner && b.owner.team !== p.team && p.tackleCd <= 0 && dist(p, b.owner) < PLAYER.tackleRange) {
      b.owner = p;
      b.receiver = null;
      b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
      b.lastTouch = p.team;
      p.tackleCd = PLAYER.tackleCooldown;
      state.stats.tackles += 1;
      if (p.team === TEAM_HOME) setControlled(state, p);
    }
  }
}

function updateControlled(state, input, dt) {
  const p = state.controlled;
  if (!p) return;
  const axis = input.axis();
  const wantSprint = input.isHeld('sprint') && (axis.x !== 0 || axis.y !== 0);
  let speed = PLAYER.walkSpeed;
  if (wantSprint && p.stamina > 1) {
    speed = PLAYER.sprintSpeed;
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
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
  // Switch control to the home player nearest a loose ball.
  if (!state.ball.owner || state.ball.owner.team !== TEAM_HOME) {
    const near = nearestToBall(state, TEAM_HOME);
    if (near && near !== p) setControlled(state, near);
  }
}

export function updateWorld(state, input, dt, sound) {
  state.events.length = 0;
  if (state.celebrate > 0) {
    state.celebrate -= dt;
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
  }
  const beforeGoals = state.stats.goals;
  updateBall(state, dt);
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
  state.goalBanner = 0;
  state.celebrate = 0;
  state.confetti = [];
  state.crowd = 0.25;
  resetPositions(state, TEAM_HOME);
}
