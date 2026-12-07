// Aurora Cup — render.js
// One clear job: everything the eye sees — the aurora night sky, the stands
// and their crowd, the marked pitch, the goals, the kits, the ball, the glass
// scoreboard, the banners and the menu and full-time screens.

import { PITCH, TEAMS, STADIUM, PALETTE, clamp } from './config.js';
import { PHASE, clockText, possessionPercent } from './match.js';
import { PHYSICS } from './config.js';

const W = 1280;
const H = 800;

let particles = [];
let crowdPhase = 0;

export function spawnConfetti(x, y, colors, count) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 420,
      vy: -Math.random() * 320 - 60,
      life: 1.4 + Math.random(),
      age: 0,
      size: 3 + Math.random() * 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: Math.random() * Math.PI,
    });
  }
}

export function updateParticles(dt) {
  for (const p of particles) {
    p.age += dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.spin += dt * 6;
  }
  particles = particles.filter((p) => p.age < p.life && p.y < H + 20);
}

function drawAuroraSky(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, 170);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.6, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 170);
  // Three slow aurora ribbons, drawn as soft translucent bands.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const color = [PALETTE.auroraGreen, PALETTE.auroraTeal, PALETTE.auroraViolet][i];
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 26 + i * 34 + Math.sin(x * 0.004 + t * 0.4 + i * 2.1) * 18
        + Math.sin(x * 0.011 - t * 0.23 + i) * 7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = W; x >= 0; x -= 16) {
      const y = 26 + i * 34 + Math.sin(x * 0.004 + t * 0.4 + i * 2.1) * 18
        + Math.sin(x * 0.011 - t * 0.23 + i) * 7 + 26;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.16;
    ctx.fill();
  }
  ctx.restore();
  // Stars.
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173.3) % W;
    const sy = (i * 97.7) % 110;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.8 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.restore();
}

function drawStands(ctx, t, excitement) {
  // Stands: two tiers of crowd dots that bounce when the crowd roars.
  const bounce = excitement > 0.15 ? Math.sin(t * 14) * 5 * excitement : Math.sin(t * 2) * 1;
  for (const tier of [0, 1]) {
    const yBase = 108 + tier * 22;
    ctx.fillStyle = tier === 0 ? '#0d1730' : '#0a1226';
    ctx.fillRect(0, yBase - 12, W, 22);
    const colors = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD, '#ffffff'];
    for (let i = 0; i < 190; i++) {
      const x = 8 + i * 6.7;
      const bob = ((i * 7 + tier * 13) % 5 === 0) ? bounce : bounce * 0.3;
      ctx.fillStyle = colors[(i + tier * 3) % colors.length];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, yBase + bob * 0.4, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Floodlight glow.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fx of [90, W - 90]) {
    const g = ctx.createRadialGradient(fx, 96, 4, fx, 96, 150);
    g.addColorStop(0, 'rgba(255, 244, 200, 0.20)');
    g.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 150, 0, 300, 220);
  }
  ctx.restore();
}

function drawPitch(ctx) {
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchLight : PALETTE.pitchDark;
    ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  // Touchline glow and markings.
  ctx.strokeStyle = PALETTE.pitchLine;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.pitchLine;
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 132), PITCH.y + 108, 132, PITCH.height - 216);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), PITCH.y + 178, 52, PITCH.height - 356);
    ctx.beginPath();
    ctx.arc(x0 + dir * 132, PITCH.y + PITCH.height / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH.y + PITCH.height / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.x, PITCH.y, 0, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
    [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(x0, x0 + dir * PITCH.goalDepth), goalTop, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * (i * PITCH.goalDepth) / 5, goalTop);
      ctx.lineTo(x0 + dir * (i * PITCH.goalDepth) / 5, goalTop + PITCH.goalWidth);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, goalTop + (i * PITCH.goalWidth) / 6);
      ctx.lineTo(x0 + dir * PITCH.goalDepth, goalTop + (i * PITCH.goalWidth) / 6);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, goalTop);
    ctx.lineTo(x0, goalTop + PITCH.goalWidth);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, goalTop);
    ctx.lineTo(x0 + dir * PITCH.goalDepth, goalTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0, goalTop + PITCH.goalWidth);
    ctx.lineTo(x0 + dir * PITCH.goalDepth, goalTop + PITCH.goalWidth);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled, t) {
  const team = TEAMS[p.teamId];
  const bob = p.sprinting ? Math.sin(t * 18 + p.index) * 1.5 : Math.sin(t * 4 + p.index) * 0.8;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 21 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit circle with trim ring and number.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y + bob, PHYSICS.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitTrim;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = team.kitTrim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + bob + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * 10, p.y + bob + Math.sin(p.facing) * 10);
  ctx.lineTo(p.x + Math.cos(p.facing) * 17, p.y + bob + Math.sin(p.facing) * 17);
  ctx.stroke();
  // Stamina bar under the controlled player.
  if (isControlled) {
    const w = 44;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - w / 2, p.y + 26, w, 5);
    ctx.fillStyle = p.stamina < 18 ? '#ff5d5d' : PALETTE.gold;
    ctx.fillRect(p.x - w / 2, p.y + 26, (w * p.stamina) / 100, 5);
  }
}

function drawBall(ctx, ball, t) {
  const lift = ball.z;
  const scale = 1 + lift / 220;
  const bx = ball.x;
  const by = ball.y - lift;
  // Shadow shrinks as the ball rises — the shot that rises reads at speed.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 10 / scale, 3.5 / scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail when it travels fast.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, PHYSICS.ballRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2436';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1c2436';
  ctx.beginPath();
  ctx.arc(0, 0, 3.2 * scale, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.4 * scale, Math.sin(a) * 6.4 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function glassPanel(ctx, x, y, w, h, r) {
  ctx.fillStyle = PALETTE.glass;
  ctx.strokeStyle = PALETTE.glassBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function drawScoreboard(ctx, match) {
  const w = 560;
  const x = (W - w) / 2;
  const y = 12;
  glassPanel(ctx, x, y, w, 52, 14);
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS.home.kit;
  ctx.beginPath();
  ctx.arc(x + 34, y + 26, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('AURORA FC', x + 52, y + 27);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(match.scoreHome), x + 218, y + 27);
  // Clock in the middle.
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.fillText(clockText(match), x + w / 2, y + 24);
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('AURORA CUP · FINAL', x + w / 2, y + 44);
  // Away side.
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(String(match.scoreAway), x + w - 218, y + 27);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.beginPath();
  ctx.arc(x + w - 34, y + 26, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('BOREALIS UTD', x + w - 52, y + 27);
  // Shots + possession strip under the board.
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Shots ${match.stats.homeShots}–${match.stats.awayShots}   ·   Possession ${possessionPercent(match)}%–${100 - possessionPercent(match)}%   ·   Tackles ${match.stats.tackles}`,
    x + w / 2,
    y + 68,
  );
}

function drawBanner(ctx, match, t) {
  if (!match.banner) return;
  ctx.save();
  ctx.translate(W / 2, 300);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(245,197,66,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(match.banner.text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(match.banner.sub, 0, 62);
  ctx.restore();
}

function drawHintBar(ctx, match) {
  const y = H - 34;
  glassPanel(ctx, 24, y, W - 48, 24, 12);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.muted;
  const hints = match.phase === PHASE.MENU
    ? 'Press ENTER or click to kick off'
    : 'WASD / Arrows — move    ·    SPACE — pass    ·    CLICK / J — shoot    ·    SHIFT — sprint    ·    Q — switch player    ·    P — pause    ·    R — restart';
  ctx.fillText(hints, W / 2, y + 13);
}

function drawMenu(ctx, match, t) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.shadowColor = 'rgba(45, 212, 191, 0.8)';
  ctx.shadowBlur = 40;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('AURORA CUP', W / 2, 268);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('A five-a-side final under the northern lights', W / 2, 336);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('AURORA FC', W / 2 - 150, 396);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('vs', W / 2, 396);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText('BOREALIS UNITED', W / 2 + 150, 396);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 17px system-ui, sans-serif';
  const pulse = 0.65 + Math.sin(t * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('▶  Press ENTER or click to kick off  ·  2:00 on the clock, first to the final whistle wins', W / 2, 470);
  ctx.globalAlpha = 1;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Move with WASD or arrows · SPACE passes · CLICK or J shoots toward the mouse · SHIFT sprints · Q switches player', W / 2, 512);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 620;
  const h = 340;
  const x = (W - w) / 2;
  const y = 190;
  glassPanel(ctx, x, y, w, h, 20);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, y + 52);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText(`${match.scoreHome}  –  ${match.scoreAway}`, W / 2, y + 132);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Aurora FC  vs  Borealis United', W / 2, y + 182);
  const winner = match.scoreHome > match.scoreAway ? 'Aurora FC lift the Aurora Cup!'
    : match.scoreAway > match.scoreHome ? 'Borealis United lift the Aurora Cup!'
      : 'Honours even under the lights — a draw.';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(winner, W / 2, y + 222);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Shots ${match.stats.homeShots}–${match.stats.awayShots}   ·   Possession ${possessionPercent(match)}%–${100 - possessionPercent(match)}%   ·   Tackles ${match.stats.tackles}`,
    W / 2,
    y + 258,
  );
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Press R to play again', W / 2, y + 300);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 20);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to resume · R to restart', W / 2, H / 2 + 30);
}

export function renderGame(ctx, match, t) {
  crowdPhase = t;
  ctx.clearRect(0, 0, W, H);
  // Stadium apron: the dark surround the pitch sits in, so no bare page shows.
  const apron = ctx.createLinearGradient(0, 150, 0, H);
  apron.addColorStop(0, '#0d1f16');
  apron.addColorStop(1, '#08130d');
  ctx.fillStyle = apron;
  ctx.fillRect(0, 150, W, H - 150);
  drawAuroraSky(ctx, t);
  drawStands(ctx, t, match.crowdExcitement);
  drawPitch(ctx);
  drawGoals(ctx);
  // Aim line from the controlled player to the mouse when they have the ball.
  if (match.phase === PHASE.PLAY && match.controlled && match.controlled.hasBall && match.aim) {
    ctx.strokeStyle = 'rgba(245,197,66,0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(match.controlled.x, match.controlled.y);
    ctx.lineTo(match.aim.x, match.aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === match.controlled, t);
  drawBall(ctx, match.ball, t);
  updateParticles(0.016);
  for (const p of particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin);
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, match);
  if (match.banner) drawBanner(ctx, match, t);
  drawHintBar(ctx, match);
  if (match.phase === PHASE.MENU) drawMenu(ctx, match, t);
  if (match.phase === PHASE.FULLTIME) drawFullTime(ctx, match);
  if (match.phase === PHASE.PAUSED) drawPaused(ctx);
}
