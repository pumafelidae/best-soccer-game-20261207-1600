// Aurora Cup — physics.js
// One clear job: the ball and the players as moving bodies — friction, kicks,
// shots that lift, bounces off the posts, and goal-line detection.

import { PITCH, PHYSICS, clamp } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    // z is the ball's height above the turf: a shot rises, then falls.
    z: 0,
    vz: 0,
    spin: 0,
    lastTouch: null,
    lastKicker: null,
    blockCooldown: 0,
    owner: null,
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.lastKicker = null;
  ball.blockCooldown = 0;
}

export function kickBall(ball, angle, power, lift, kicker) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 2);
  ball.owner = null;
  if (kicker) ball.lastTouch = kicker.teamId;
  ball.lastKicker = kicker || null;
  ball.blockCooldown = 0;
}

export function updateBall(ball, dt) {
  // Previous position: blocks test the segment the ball travelled, not just
  // its landing spot, so a fast shot cannot tunnel past the goalkeeper.
  ball.px = ball.x;
  ball.py = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= Math.pow(PHYSICS.ballFriction, dt * 60);
  ball.vy *= Math.pow(PHYSICS.ballFriction, dt * 60);
  if (Math.hypot(ball.vx, ball.vy) < PHYSICS.ballStopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Height: gravity pulls a lifted ball back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 520 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (ball.blockCooldown > 0) ball.blockCooldown -= dt;
  keepBallInPitch(ball);
}

function keepBallInPitch(ball) {
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = PITCH.y + (PITCH.height + PITCH.goalWidth) / 2;
  const r = PHYSICS.ballRadius;
  // Side walls, except the goal mouths.
  if (ball.y < top + r) { ball.y = top + r; ball.vy = Math.abs(ball.vy) * PHYSICS.postBounce; }
  if (ball.y > bottom - r) { ball.y = bottom - r; ball.vy = -Math.abs(ball.vy) * PHYSICS.postBounce; }
  // Behind each goal line the ball may only travel inside the goal mouth.
  if (ball.x < left + r) {
    if (ball.y > goalTop && ball.y < goalBottom) {
      // Inside the goal: let it settle into the net.
      if (ball.x < left - PITCH.goalDepth + r) { ball.x = left - PITCH.goalDepth + r; ball.vx = 0; }
    } else {
      ball.x = left + r;
      ball.vx = Math.abs(ball.vx) * PHYSICS.postBounce;
    }
  }
  if (ball.x > right - r) {
    if (ball.y > goalTop && ball.y < goalBottom) {
      if (ball.x > right + PITCH.goalDepth - r) { ball.x = right + PITCH.goalDepth - r; ball.vx = 0; }
    } else {
      ball.x = right - r;
      ball.vx = -Math.abs(ball.vx) * PHYSICS.postBounce;
    }
  }
}

// Returns 'home' when the ball fully crosses the away goal line, 'away' for the
// home goal line, and null otherwise. A goal only counts while the ball is low.
export function checkGoal(ball) {
  if (ball.z > 26) return null;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const goalTop = PITCH.y + (PITCH.height - PITCH.goalWidth) / 2;
  const goalBottom = PITCH.y + (PITCH.height + PITCH.goalWidth) / 2;
  if (ball.y < goalTop || ball.y > goalBottom) return null;
  if (ball.x <= left - PITCH.goalDepth + PHYSICS.ballRadius + 2) return 'away';
  if (ball.x >= right + PITCH.goalDepth - PHYSICS.ballRadius - 2) return 'home';
  return null;
}

export function makePlayer(teamId, index, slot) {
  return {
    teamId,
    index,
    role: slot.role,
    homeX: slot.x,
    homeY: slot.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: PHYSICS.playerBaseSpeed,
    stamina: 100,
    sprinting: false,
    hasBall: false,
    facing: teamId === 'home' ? 0 : Math.PI,
    kickCooldown: 0,
    // Seconds before the carrier picks their next move: a fresh carrier
    // dribbles first instead of passing the ball away instantly.
    thinkTimer: 0,
    // Decision counts (shoot / pass / dribble): play-test telemetry that shows
    // whether each side's attack actually creates chances.
    decisions: { shoot: 0, pass: 0, dribble: 0 },
    number: index + 1,
  };
}

export function movePlayer(player, dx, dy, dt, sprint) {
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    player.vx = 0;
    player.vy = 0;
    player.sprinting = false;
    return;
  }
  const tired = player.stamina < 18;
  let speed = player.speed * (tired ? 0.72 : 1);
  player.sprinting = false;
  if (sprint && player.stamina > 0) {
    speed *= PHYSICS.sprintMultiplier;
    player.sprinting = true;
    player.stamina = clamp(player.stamina - 34 * dt, 0, 100);
  } else {
    player.stamina = clamp(player.stamina + 16 * dt, 0, 100);
  }
  player.vx = (dx / len) * speed;
  player.vy = (dy / len) * speed;
  player.x = clamp(player.x + player.vx * dt, PITCH.x - 6, PITCH.x + PITCH.width + 6);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 6, PITCH.y + PITCH.height + 6);
  player.facing = Math.atan2(dy, dx);
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

// A loose ball sticks to the first player who reaches it; a tackler can win it
// back when the carrier is close and the tackle is timed.
export function resolveBallPickup(ball, players) {
  if (ball.owner) return;
  if (Math.hypot(ball.vx, ball.vy) > 340) return;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PHYSICS.playerRadius + PHYSICS.ballRadius + 4 && ball.z < 30) {
      ball.owner = p;
      p.hasBall = true;
      // A short beat before the carrier's first decision: long enough to
      // dribble, short enough that the pressing defender does not always
      // arrive first and take the ball before any decision is made.
      p.thinkTimer = 0.4;
      ball.vx = 0;
      ball.vy = 0;
      ball.lastTouch = p.teamId;
      return;
    }
  }
}

// A fast loose ball that runs into a player is blocked: the goalkeeper always
// gets a body in the way, an outfielder sometimes does. Without this a shot
// could only be stopped by the woodwork — every shot on target scored.
export function resolveBallBlocks(ball, players) {
  if (ball.owner || ball.blockCooldown > 0) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 300) return null;
  // Test the travelled segment in three samples, not just the landing spot.
  const samples = [
    { x: ball.x, y: ball.y },
    { x: (ball.x + (ball.px ?? ball.x)) / 2, y: (ball.y + (ball.py ?? ball.y)) / 2 },
    { x: ball.px ?? ball.x, y: ball.py ?? ball.y },
  ];
  for (const p of players) {
    if (p === ball.lastKicker) continue;
    // Never block your own team's ball: the intended receiver must be able
    // to catch a pass, and a shot must not bounce off its own forward.
    if (p.teamId === ball.lastTouch) continue;
    const reach = PHYSICS.playerRadius + PHYSICS.ballRadius + (p.role === 'GK' ? 4 : 2);
    let hit = null;
    for (const s of samples) {
      const d = Math.hypot(p.x - s.x, p.y - s.y);
      if (d < reach) { hit = { d, sx: s.x, sy: s.y }; break; }
    }
    if (!hit) continue;
    // The keeper gets a body in the way most times — not every time: one in
    // five would-be blocks is a yard too far to reach.
    if (p.role === 'GK' && Math.random() < 0.2) continue;
    if (p.role !== 'GK' && Math.random() < 0.4) continue;
    const d = hit.d || 1;
    const nx = (hit.sx - p.x) / d;
    const ny = (hit.sy - p.y) / d;
    const approaching = ball.vx * nx + ball.vy * ny;
    if (approaching >= 0) continue;
    ball.vx -= 2 * approaching * nx;
    ball.vy -= 2 * approaching * ny;
    ball.vx *= 0.45;
    ball.vy *= 0.45;
    ball.vz = Math.max(ball.vz, 60);
    ball.blockCooldown = 0.5;
    ball.lastTouch = p.teamId;
    return p;
  }
  return null;
}

export function dribbleBall(ball) {
  if (!ball.owner) return;
  const p = ball.owner;
  ball.x = p.x + Math.cos(p.facing) * 20;
  ball.y = p.y + Math.sin(p.facing) * 20;
  ball.z = 0;
}

export function stealBall(ball, tackler, carrier) {
  if (!carrier || carrier === tackler) return false;
  const d = Math.hypot(tackler.x - carrier.x, tackler.y - carrier.y);
  if (d > PHYSICS.tackleRadius) return false;
  if (tackler.kickCooldown > 0) return false;
  tackler.kickCooldown = 0.9;
  carrier.hasBall = false;
  ball.owner = tackler;
  tackler.hasBall = true;
  ball.lastTouch = tackler.teamId;
  ball.vx = 0;
  ball.vy = 0;
  return true;
}
