// Aurora Cup — render.js
// One clear job: everything the eye sees — the aurora night sky, the stands
// and their crowd, the marked pitch, the goals, the kits, the ball, the glass
// scoreboard, the banners and the menu and full-time screens.
//
// v2 (8 Des 2026): real human player figures instead of numbered circles —
// drop shadow, swinging legs, shorts, shaded torso, arms, head with kit
// headband, chest number badge; lean follows p.facing. Stadium rebuilt with
// 3-tier figurine crowd, floodlight towers + light cones, pitch light
// gradient + vignette + grass texture, denser goal nets. Menu title moved
// into the sky band so the middle of the pitch stays clear.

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
  // Floodlight towers: dark masts with a lamp panel, standing behind the stands.
  for (const fx of [90, W - 90]) {
    ctx.fillStyle = '#0a1226';
    ctx.fillRect(fx - 3, 30, 6, 62);
    ctx.fillStyle = '#131f3d';
    ctx.beginPath();
    ctx.roundRect(fx - 26, 14, 52, 18, 4);
    ctx.fill();
    for (let l = 0; l < 4; l++) {
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath();
      ctx.arc(fx - 18 + l * 12, 23, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Light cone washing down toward the pitch.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(0, 32, 0, 420);
    cone.addColorStop(0, 'rgba(255, 244, 200, 0.10)');
    cone.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 20, 32);
    ctx.lineTo(fx + 20, 32);
    ctx.lineTo(fx + (fx < W / 2 ? 250 : -250), 430);
    ctx.lineTo(fx - (fx < W / 2 ? 250 : -250), 430);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Stands: dark structure, three tiers of crowd figurines (head + body)
  // that bounce when the crowd roars, each tier with a railing line.
  const bounce = excitement > 0.15 ? Math.sin(t * 14) * 5 * excitement : Math.sin(t * 2) * 1;
  ctx.fillStyle = '#0a1226';
  ctx.fillRect(0, 84, W, 66);
  const colors = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD, '#ffffff', '#ff9d5c'];
  for (let tier = 0; tier < 3; tier++) {
    const yBase = 98 + tier * 18;
    ctx.fillStyle = tier === 1 ? '#0d1730' : '#0a1226';
    ctx.fillRect(0, yBase - 9, W, 18);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, yBase - 9);
    ctx.lineTo(W, yBase - 9);
    ctx.stroke();
    for (let i = 0; i < 150; i++) {
      const x = 10 + i * 8.5;
      const jitter = ((i * 13 + tier * 7) % 3) - 1;
      const bob = ((i * 7 + tier * 13) % 5 === 0) ? bounce : bounce * 0.3;
      const c = colors[(i + tier * 3) % colors.length];
      // Body.
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.roundRect(x - 2.8, yBase - 1 + bob * 0.4 + jitter, 5.6, 7, 2);
      ctx.fill();
      // Head.
      ctx.fillStyle = PALETTE.skinTones[(i + tier) % PALETTE.skinTones.length];
      ctx.beginPath();
      ctx.arc(x, yBase - 4 + bob * 0.4 + jitter, 2.6, 0, Math.PI * 2);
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
  // Fine grass texture: deterministic short strokes, low alpha.
  ctx.save();
  for (let i = 0; i < 320; i++) {
    const gx = PITCH.x + ((i * 97.31) % PITCH.width);
    const gy = PITCH.y + ((i * 57.77) % PITCH.height);
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 3, gy + 1);
    ctx.stroke();
  }
  ctx.restore();
  // Vertical light falloff: brighter under the floodlights, darker at the far edge.
  const light = ctx.createLinearGradient(0, PITCH.y, 0, PITCH.y + PITCH.height);
  light.addColorStop(0, 'rgba(255,255,255,0.07)');
  light.addColorStop(0.45, 'rgba(255,255,255,0)');
  light.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = light;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Radial vignette: the edges of the pitch fall into shadow.
  const vig = ctx.createRadialGradient(
    PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, PITCH.height * 0.42,
    PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, PITCH.width * 0.62,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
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
    // Net, denser mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(x0, x0 + dir * PITCH.goalDepth), goalTop, PITCH.goalDepth, PITCH.goalWidth);
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + dir * (i * PITCH.goalDepth) / 9, goalTop);
      ctx.lineTo(x0 + dir * (i * PITCH.goalDepth) / 9, goalTop + PITCH.goalWidth);
      ctx.stroke();
    }
    for (let i = 1; i < 11; i++) {
      ctx.beginPath();
      ctx.moveTo(x0, goalTop + (i * PITCH.goalWidth) / 11);
      ctx.lineTo(x0 + dir * PITCH.goalDepth, goalTop + (i * PITCH.goalWidth) / 11);
      ctx.stroke();
    }
    // Posts and crossbar, white with a highlight edge.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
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
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0 - dir * 1.5, goalTop);
    ctx.lineTo(x0 - dir * 1.5, goalTop + PITCH.goalWidth);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled, t) {
  const team = TEAMS[p.teamId];
  const isGK = p.role === 'GK';
  const kit = isGK ? PALETTE.gkKit : team.kit;
  const trim = isGK ? '#ffffff' : team.kitTrim;
  const skin = PALETTE.skinTones[p.index % PALETTE.skinTones.length];
  const bob = p.sprinting ? Math.sin(t * 18 + p.index) * 1.5 : Math.sin(t * 4 + p.index) * 0.8;
  // Lean into the facing direction; head leads slightly.
  const lean = Math.cos(p.facing) * 3.5;
  const cx = p.x + lean;
  const cy = p.y + bob;
  // Running cycle: legs swing opposite, arms counter-swing.
  const runPhase = t * (p.sprinting ? 16 : 9) + p.index * 1.7;
  const swing = p.sprinting ? 8 : 5.5;
  const s1 = Math.sin(runPhase) * swing;
  const s2 = Math.sin(runPhase + Math.PI) * swing;
  // Shadow (collision radius stays PHYSICS.playerRadius = 15; the figure is
  // drawn inside that footprint).
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 15, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, 21 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.save();
  ctx.lineCap = 'round';
  // Legs: dark socks, kit boots.
  ctx.strokeStyle = '#20242e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 3, cy + 2);
  ctx.lineTo(cx - 4 + s1, cy + 14);
  ctx.moveTo(cx + 3, cy + 2);
  ctx.lineTo(cx + 4 + s2, cy + 14);
  ctx.stroke();
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(cx - 4 + s1, cy + 14, 3, 0, Math.PI * 2);
  ctx.arc(cx + 4 + s2, cy + 14, 3, 0, Math.PI * 2);
  ctx.fill();
  // Shorts: trim-coloured, slightly wider than the torso.
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.roundRect(cx - 8, cy - 1, 16, 6, 2.5);
  ctx.fill();
  // Torso: kit capsule with a shading strip and a trim collar.
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.roundRect(cx - 8, cy - 12, 16, 13, 5);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  // Shading falls on the side away from the facing direction, so the
  // torso itself shows which way the player is turned.
  const shadeX = Math.cos(p.facing) >= 0 ? cx + 4 : cx - 8;
  ctx.roundRect(shadeX, cy - 12, 4, 13, 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(cx - 8, cy - 12, 16, 2);
  // Arms: kit sleeves, counter-swinging with the legs — drawn wide enough
  // to read at match scale.
  ctx.strokeStyle = kit;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 9);
  ctx.lineTo(cx - 12 - s2 * 0.6, cy + 2);
  ctx.moveTo(cx + 8, cy - 9);
  ctx.lineTo(cx + 12 - s1 * 0.6, cy + 2);
  ctx.stroke();
  // Head: skin, hair cap in trim, kit headband.
  const hx = cx + Math.cos(p.facing) * 2.5;
  const hy = cy - 17;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(hx, hy - 1, 5.5, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kit;
  ctx.fillRect(hx - 5.5, hy - 2.5, 11, 2.4);
  // Chest badge: small white badge with the shirt number (~9px).
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.beginPath();
  ctx.roundRect(cx - 5, cy - 9, 10, 8, 2);
  ctx.fill();
  ctx.fillStyle = team.kitTrim;
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), cx, cy - 4.5);
  ctx.restore();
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
  glassPanel(ctx, x, y, w, 56, 14);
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
  // Gold dividers separating the team names from the scores — kept well
  // clear of the centre clock (a divider through the timer reads as a bug).
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  for (const dx of [x + 180, x + w - 180]) {
    ctx.beginPath();
    ctx.moveTo(dx, y + 12);
    ctx.lineTo(dx, y + 44);
    ctx.stroke();
  }
  // Clock in the middle, alone in the panel — no sub-label underneath it,
  // so nothing can ever read as overlapping the time.
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.fillText(clockText(match), x + w / 2, y + 28);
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
  // Shots + possession strip under the board — hidden on the menu, where
  // the title sits in the same band.
  if (match.phase === PHASE.MENU) return;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Shots ${match.stats.homeShots}–${match.stats.awayShots}   ·   Possession ${possessionPercent(match)}%–${100 - possessionPercent(match)}%   ·   Tackles ${match.stats.tackles}`,
    x + w / 2,
    y + 72,
  );
}

function drawBanner(ctx, match, t) {
  if (!match.banner) return;
  ctx.save();
  ctx.translate(W / 2, 300);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(245,197,66,0.65)';
  ctx.shadowBlur = 34;
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(match.banner.text, 0, 0);
  ctx.shadowBlur = 0;
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(match.banner.sub, 0, 56);
  // Scorer sub-line, when the match knows who scored.
  if (match.goalScorer) {
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.fillText(`Scorer — No. ${match.goalScorer.number} · ${match.goalScorer.role}`, 0, 86);
  }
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

function drawChip(ctx, cx, y, label, color) {
  ctx.font = '700 17px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 34;
  const x = cx - w / 2;
  ctx.fillStyle = 'rgba(10, 18, 38, 0.72)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 34, 17);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 30, y + 18);
}

function drawMenu(ctx, match, t) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Title lives in the sky band above the pitch — the middle of the
  // pitch stays clear.
  ctx.save();
  ctx.shadowColor = 'rgba(45, 212, 191, 0.8)';
  ctx.shadowBlur = 32;
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 60px system-ui, sans-serif';
  ctx.fillText('AURORA CUP', W / 2, 106);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('A five-a-side final under the northern lights', W / 2, 146);
  // Team chips, high on the pitch — never over the centre circle.
  drawChip(ctx, W / 2 - 170, 178, 'AURORA FC', TEAMS.home.kit);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('vs', W / 2, 196);
  drawChip(ctx, W / 2 + 170, 178, 'BOREALIS UNITED', TEAMS.away.kit);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '600 17px system-ui, sans-serif';
  const pulse = 0.65 + Math.sin(t * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillText('Press ENTER or click to kick off  ·  2:00 on the clock', W / 2, 248);
  ctx.globalAlpha = 1;
  // Controls live only in the bottom hint bar.
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(6, 10, 26, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 620;
  const h = 340;
  const x = (W - w) / 2;
  const y = 190;
  glassPanel(ctx, x, y, w, h, 20);
  // Gold rule across the top of the panel, keeping the aurora identity.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 24, y + 14);
  ctx.lineTo(x + w - 24, y + 14);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('FULL TIME', W / 2, y + 52);
  // Gold divider under the title.
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 90, y + 82);
  ctx.lineTo(W / 2 + 90, y + 82);
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText(`${match.scoreHome}  –  ${match.scoreAway}`, W / 2, y + 132);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Aurora FC  vs  Borealis United', W / 2, y + 182);
  const winner = match.scoreHome > match.scoreAway ? 'Aurora FC lift the Aurora Cup!'
    : match.scoreAway > match.scoreHome ? 'Borealis United lift the Aurora Cup!'
      : 'Honours even under the lights — a draw.';
  // Winner line on a soft gold pill.
  ctx.font = '600 19px system-ui, sans-serif';
  const ww = ctx.measureText(winner).width + 36;
  ctx.fillStyle = 'rgba(245,197,66,0.12)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - ww / 2, y + 206, ww, 32, 16);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(winner, W / 2, y + 223);
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(
    `Shots ${match.stats.homeShots}–${match.stats.awayShots}   ·   Possession ${possessionPercent(match)}%–${100 - possessionPercent(match)}%   ·   Tackles ${match.stats.tackles}`,
    W / 2,
    y + 262,
  );
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Press R to play again', W / 2, y + 302);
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
