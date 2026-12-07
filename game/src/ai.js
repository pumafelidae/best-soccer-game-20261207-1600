// Aurora Cup — ai.js
// One clear job: the brains of every player the user is not controlling —
// formation slots, pressing the carrier, supporting runs, through-ball
// choices, shooting when the angle is open, and a goalkeeper who dives.

import { PITCH, PHYSICS, FORMATION, clamp } from './config.js';
import { movePlayer, kickBall } from './physics.js';

function slotPosition(teamId, slot, ball) {
  const dir = teamId === 'home' ? 1 : -1;
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  // The whole shape shifts toward the ball: a team presses up the pitch together.
  // The shift is the same for both teams — each side's base slot is already
  // mirrored — so both shapes follow the ball instead of one backing away.
  const shiftX = (ball.x - cx) * 0.28;
  const shiftY = (ball.y - cy) * 0.18;
  const x = dir === 1
    ? PITCH.x + slot.x * PITCH.width + shiftX
    : PITCH.x + (1 - slot.x) * PITCH.width + shiftX;
  const y = PITCH.y + slot.y * PITCH.height + shiftY;
  return { x: clamp(x, PITCH.x + 14, PITCH.x + PITCH.width - 14), y: clamp(y, PITCH.y + 14, PITCH.y + PITCH.height - 14) };
}

function goalTarget(teamId) {
  const cy = PITCH.y + PITCH.height / 2;
  return teamId === 'home'
    ? { x: PITCH.x + PITCH.width + 30, y: cy }
    : { x: PITCH.x - 30, y: cy };
}

function angleTo(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

function shootOrPass(player, ball, mates, foes, dt, onShot) {
  const target = goalTarget(player.teamId);
  const distGoal = Math.hypot(target.x - player.x, target.y - player.y);
  const goalAngle = angleTo(player.x, player.y, target.x, target.y);
  // Open shot: close enough, roughly central, no defender in the lane — and at
  // close range a shot beats a defender anyway, so take it.
  const central = Math.abs(player.y - (PITCH.y + PITCH.height / 2)) < 160;
  const laneBlocked = foes.some((f) => {
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d > 170 || d < 20) return false;
    const a = angleTo(player.x, player.y, f.x, f.y);
    return Math.abs(((a - goalAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.35;
  });
  if (distGoal < 320 && central && (!laneBlocked || distGoal < 240)) {
    const aim = goalAngle + (Math.random() - 0.5) * 0.3;
    kickBall(ball, aim, PHYSICS.shootSpeed, 150 + Math.random() * 90, player);
    player.hasBall = false;
    player.decisions.shoot += 1;
    if (onShot) onShot(player.teamId, Math.round(distGoal));
    return 'shoot';
  }
  // A defender in the lane at shooting range: drive at the defence instead of
  // passing sideways — close the last yards, then the shot is on.
  if (distGoal < 320 && central && laneBlocked) {
    player.decisions.dribble += 1;
    return 'dribble';
  }
  // Otherwise pick the teammate furthest upfield with a clear lane — but only
  // when the pass is genuinely good. A sideways or backwards pass from the
  // furthest-forward carrier just resets the attack to the halfway line, so a
  // poor pass loses to carrying the ball toward goal instead.
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === player) continue;
    const forward = (m.x - player.x) * (player.teamId === 'home' ? 1 : -1);
    const d = Math.hypot(m.x - player.x, m.y - player.y);
    if (d < 60 || d > 480) continue;
    const blocked = foes.some((f) => Math.hypot(f.x - (player.x + m.x) / 2, f.y - (player.y + m.y) / 2) < 34);
    const score = forward * 1.6 - d * 0.4 - (blocked ? 220 : 0) + Math.random() * 30;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  if (best && bestScore > 40) {
    const lead = 0.35;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    kickBall(ball, angleTo(player.x, player.y, tx, ty), PHYSICS.passSpeed, 12, player);
    player.hasBall = false;
    player.decisions.pass += 1;
    return 'pass';
  }
  // No pass on: carry it upfield.
  player.decisions.dribble += 1;
  return 'dribble';
}

function chaseBall(player, ball, dt, sprint) {
  const d = Math.hypot(ball.x - player.x, ball.y - player.y);
  if (d < 4) return;
  movePlayer(player, ball.x - player.x, ball.y - player.y, dt, sprint && d > 200);
}

export function updateAIPlayer(player, ball, mates, foes, dt, onShot) {
  const slot = FORMATION[player.teamId][player.index];
  const home = slotPosition(player.teamId, slot, ball);
  const carrier = ball.owner;
  const myTeamHasBall = carrier && carrier.teamId === player.teamId;

  // A goalkeeper who has the ball plays it out at once — a keeper who holds
  // it forever stalls the match while everyone waits.
  if (carrier === player && player.role === 'GK') {
    shootOrPass(player, ball, mates, foes, dt, onShot);
    return;
  }

  if (player.role === 'GK') {
    updateGoalkeeper(player, ball, dt);
    return;
  }

  if (carrier === player) {
    // A fresh carrier dribbles upfield first, then picks a move — the ball
    // does not ping-pong away the instant it arrives.
    if (player.thinkTimer > 0) {
      player.thinkTimer -= dt;
      const target = goalTarget(player.teamId);
      movePlayer(player, target.x - player.x, (target.y - player.y) * 0.25, dt, false);
      return;
    }
    const action = shootOrPass(player, ball, mates, foes, dt, onShot);
    if (action === 'dribble') {
      player.thinkTimer = 0.35;
      const target = goalTarget(player.teamId);
      const dirX = target.x - player.x;
      const dirY = (target.y - player.y) * 0.25 + (Math.random() - 0.5) * 40;
      movePlayer(player, dirX, dirY, dt, false);
    }
    return;
  }

  if (myTeamHasBall) {
    // Support run: push into space ahead of the carrier, off the ball.
    const dir = player.teamId === 'home' ? 1 : -1;
    const ahead = {
      x: clamp(home.x + dir * 90, PITCH.x + 20, PITCH.x + PITCH.width - 20),
      y: home.y,
    };
    const d = Math.hypot(ahead.x - player.x, ahead.y - player.y);
    if (d > 18) movePlayer(player, ahead.x - player.x, ahead.y - player.y, dt, false);
    return;
  }

  // Defending: the closest outfielder presses the carrier, the rest hold shape
  // and mark the nearest attacker.
  const outfielders = mates.filter((m) => m.role !== 'GK');
  const presser = outfielders.reduce((a, b) => {
    const da = Math.hypot(a.x - ball.x, a.y - ball.y);
    const db = Math.hypot(b.x - ball.x, b.y - ball.y);
    return db < da ? b : a;
  });
  if (player === presser) {
    chaseBall(player, ball, dt, true);
    return;
  }
  const d = Math.hypot(home.x - player.x, home.y - player.y);
  if (d > 14) movePlayer(player, home.x - player.x, home.y - player.y, dt, false);
}

function updateGoalkeeper(player, ball, dt) {
  const dir = player.teamId === 'home' ? 1 : -1;
  const lineX = dir === 1
    ? PITCH.x + 26
    : PITCH.x + PITCH.width - 26;
  // Track the ball across the mouth, stepping out when it comes close.
  const ballComing = (ball.x - (PITCH.x + PITCH.width / 2)) * dir < -140;
  const targetX = ballComing ? lineX + dir * 42 : lineX;
  const targetY = PITCH.y + PITCH.height / 2
    + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.35;
  const dx = targetX - player.x;
  const dy = targetY - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 6) {
    const fast = Math.hypot(ball.vx, ball.vy) > 420;
    movePlayer(player, dx, dy, dt, fast);
  }
  // Dive at a fast ball heading for this goal: the ball travels toward the
  // goal this keeper defends, which is opposite the team's attack direction.
  if (ball.owner === null && Math.hypot(ball.vx, ball.vy) > 380) {
    const headingToGoal = ball.vx * dir < 0;
    const nearLine = Math.abs(ball.x - lineX) < 150;
    if (headingToGoal && nearLine && Math.abs(ball.y - player.y) < 90) {
      movePlayer(player, 0, ball.y - player.y, dt, true);
    }
  }
}

// The user switches control to the teammate nearest the ball.
export function nearestTeammateToBall(team, ball, exclude) {
  let best = null;
  let bestD = Infinity;
  for (const p of team) {
    if (p === exclude || p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || team[1];
}
