// All drawing: the stands and crowd, the striped pitch with its marked
// areas, two goals, readable kits, the ball with its trail and shadow, the
// scoreboard and clock, and every screen overlay. Canvas 2D only.
import { BALL, FIELD, GOAL, PITCH, PLAYER, TEAM_AWAY, TEAM_HOME } from './config.js';
import { FONT, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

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

function drawCrowd(ctx, state, t) {
  const cols = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
  for (let row = 0; row < 2; row++) {
    const yTop = 70 + row * 15;
    const yBot = 664 + row * 18;
    for (let x = 16; x < FIELD.width - 16; x += 14) {
      const i = Math.floor(x / 14) + row * 97;
      const bounce = state.crowd > 0.6 && (i % 3 === 0) ? Math.abs(Math.sin(t * 9 + i)) * 7 * state.crowd : 0;
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath();
      ctx.arc(x, yTop - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, yBot - bounce, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPitch(ctx) {
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH.y, PITCH.w / 10 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes, penalty spots and arcs.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 118, 150, PITCH.h - 236);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 198, 62, PITCH.h - 396);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, PITCH.y + PITCH.h / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  for (const [cx, cy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x, GOAL.mouthTop, GOAL.depth, GOAL.mouthBottom - GOAL.mouthTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let gy = GOAL.mouthTop + 12; gy < GOAL.mouthBottom; gy += 14) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + GOAL.depth, gy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side === 0 ? PITCH.x : PITCH.x + PITCH.w, GOAL.mouthTop);
    ctx.lineTo(side === 0 ? PITCH.x : PITCH.x + PITCH.w, GOAL.mouthBottom);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, t) {
  const bob = Math.hypot(p.vx, p.vy) > 40 ? Math.sin(t * 14 + p.num * 2) * 1.5 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius * 0.9, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.team.colour;
  ctx.strokeStyle = p.team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob * 0.3, PLAYER.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.team.trim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + bob * 0.3 + 0.5);
  if (p.role === 'GK') {
    ctx.fillStyle = '#fde68a';
    ctx.font = `bold 9px ${FONT}`;
    ctx.fillText('GK', p.x, p.y - PLAYER.radius - 8);
  }
  if (p.controlled) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
    ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 24);
    ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 24);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBall(ctx, b) {
  const lift = b.z || 0;
  const scale = 1 + lift / 260;
  for (let i = 0; i < b.trail.length; i++) {
    const tp = b.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (i / b.trail.length) * 0.25})`;
    ctx.beginPath();
    ctx.arc(tp.x, tp.y, BALL.radius * (0.5 + (i / b.trail.length) * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + BALL.radius, BALL.radius * 0.9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(b.x, b.y - lift, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x - 5, b.y - lift - 3, 1.6, 0, Math.PI * 2);
  ctx.arc(b.x + 5, b.y - lift - 3, 1.6, 0, Math.PI * 2);
  ctx.arc(b.x - 4, b.y - lift + 4, 1.6, 0, Math.PI * 2);
  ctx.arc(b.x + 4, b.y - lift + 4, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, state) {
  const w = 640;
  const x = (FIELD.width - w) / 2;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 8, w, 52, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, 8, w, 52, 10);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAM_HOME.colour;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(TEAM_HOME.name, x + 92, 35);
  ctx.fillStyle = TEAM_AWAY.colour;
  ctx.fillText(TEAM_AWAY.name, x + w - 138, 35);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, x + w / 2, 34);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(fmtClock(state.clock), x + w / 2 - 138, 35);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(state.clock > 60 ? 'BABAK 1' : 'BABAK 2', x + w - 62, 35);
}

function drawHud(ctx, state) {
  const p = state.controlled;
  if (!p) return;
  const x = 24;
  const y = FIELD.height - 52;
  ctx.fillStyle = '#0a0e16';
  roundRect(ctx, x, y, 250, 36, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA', x + 10, y + 18);
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, x + 82, y + 11, 150, 14, 7);
  ctx.fill();
  ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f87171';
  roundRect(ctx, x + 82, y + 11, Math.max(14, 150 * (p.stamina / 100)), 14, 7);
  ctx.fill();
  ctx.fillStyle = '#0a0e16';
  roundRect(ctx, FIELD.width - 474, FIELD.height - 52, 450, 36, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'right';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('WASD gerak · Shift lari · X operan · Spasi tembak · P jeda', FIELD.width - 24, FIELD.height - 34);
  ctx.fillText(`Operan ${state.stats.passes} · Tembakan ${state.stats.shots} · Tekel ${state.stats.tackles}`, FIELD.width - 24, FIELD.height - 14);
}

function drawGoalBanner(ctx, state) {
  if (state.goalBanner <= 0 || !state.goalTeam) return;
  const a = Math.min(1, state.goalBanner);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,14,22,0.55)';
  ctx.fillRect(0, 250, FIELD.width, 130);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 84px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOOOL!', FIELD.width / 2, 300);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`${state.goalTeam.name} mencetak gol!  ${state.score.home} - ${state.score.away}`, FIELD.width / 2, 352);
  ctx.restore();
  for (const c of state.confetti) {
    ctx.fillStyle = c.colour;
    ctx.fillRect(c.x, c.y, 7, 10);
  }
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
  ctx.fillText('WASD / panah untuk bergerak  ·  Shift untuk lari (stamina)', FIELD.width / 2, 330);
  ctx.fillText('X untuk operan  ·  Spasi / Z untuk tembak  ·  P untuk jeda  ·  M untuk bisu', FIELD.width / 2, 360);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText('Tekan Enter atau klik untuk kick-off', FIELD.width / 2, 420);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Pertandingan 2 menit. Menangkan derby kampung ini.', FIELD.width / 2, 462);
  if (state.best > 0) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`Rekor kemenangan terbesar: ${state.best} gol`, FIELD.width / 2, 500);
  }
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

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,20,0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('FULL TIME', FIELD.width / 2, 220);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(`${TEAM_HOME.name}  ${state.score.home} - ${state.score.away}  ${TEAM_AWAY.name}`, FIELD.width / 2, 300);
  const winner = state.score.home > state.score.away ? TEAM_HOME : state.score.away > state.score.home ? TEAM_AWAY : null;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = winner ? winner.colour : PALETTE.muted;
  ctx.fillText(winner ? `${winner.name} MENANG!` : 'HASIL IMBANG!', FIELD.width / 2, 356);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(`Operan ${state.stats.passes}  ·  Tembakan ${state.stats.shots}  ·  Tekel ${state.stats.tackles}  ·  Gol ${state.stats.goals}`, FIELD.width / 2, 404);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Tekan Enter untuk main lagi', FIELD.width / 2, 458);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function draw(state, t) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawPitch(ctx);
    drawCrowd(ctx, state, t);
    drawGoals(ctx);
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(ctx, p, t);
    drawBall(ctx, state.ball);
    drawScoreboard(ctx, state);
    if (state.screen === SCREEN_PLAY) drawHud(ctx, state);
    drawGoalBanner(ctx, state);
    if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
    else if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
    else if (state.screen === SCREEN_OVER) drawOver(ctx, state);
  }
  return { draw };
}
