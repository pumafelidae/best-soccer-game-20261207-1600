// Aurora Cup — match.js
// One clear job: the match itself — its state machine (menu, kickoff, play,
// goal, full time), the clock, the score, the stats, and the events the HUD
// and the crowd react to.

import { MATCH, PITCH, TEAMS, FORMATION, PHYSICS, clamp } from './config.js';
import { makeBall, resetBallToCentre, checkGoal, resolveBallPickup, resolveBallBlocks, dribbleBall, stealBall, makePlayer, movePlayer, kickBall, updateBall } from './physics.js';
import { updateAIPlayer, nearestTeammateToBall } from './ai.js';

export const PHASE = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function makeMatch() {
  const match = {
    phase: PHASE.MENU,
    phaseBeforePause: PHASE.PLAY,
    clock: MATCH.durationSeconds,
    scoreHome: 0,
    scoreAway: 0,
    phaseTimer: 0,
    lastGoalTeam: null,
    goalScorer: null,
    ball: makeBall(),
    players: [],
    controlled: null,
    stats: { homeShots: 0, awayShots: 0, homePossession: 0, awayPossession: 0, tackles: 0, homeBlocks: 0, awayBlocks: 0 },
    // Shot-distance telemetry: total distance and count per team, for balance.
    shotStats: { home: { n: 0, sum: 0 }, away: { n: 0, sum: 0 } },
    events: [],
    crowdExcitement: 0,
    banner: null,
    // Seconds since the user last touched a control: past 2 s the captain
    // plays on auto-pilot, so an idle player never just stands on the ball.
    idleTime: 0,
  };
  resetTeams(match);
  return match;
}

export function resetTeams(match) {
  match.players = [];
  for (const teamId of ['home', 'away']) {
    for (let i = 0; i < MATCH.playersPerTeam; i++) {
      const slot = FORMATION[teamId][i];
      const p = makePlayer(teamId, i, slot);
      placeAtSlot(match, p, slot);
      match.players.push(p);
    }
  }
  match.controlled = match.players.find((p) => p.teamId === 'home' && p.role === 'ATT');
}

function placeAtSlot(match, player, slot) {
  const dir = player.teamId === 'home' ? 1 : -1;
  const x = dir === 1
    ? PITCH.x + slot.x * PITCH.width
    : PITCH.x + (1 - slot.x) * PITCH.width;
  player.x = x;
  player.y = PITCH.y + slot.y * PITCH.height;
  player.vx = 0;
  player.vy = 0;
  player.stamina = 100;
  player.hasBall = false;
  player.kickCooldown = 0;
}

export function startMatch(match) {
  match.scoreHome = 0;
  match.scoreAway = 0;
  // clockOverride is a debug hook (?clock=N): a short match for play-testing.
  match.clock = match.clockOverride > 0 ? match.clockOverride : MATCH.durationSeconds;
  match.stats = { homeShots: 0, awayShots: 0, homePossession: 0, awayPossession: 0, tackles: 0, homeBlocks: 0, awayBlocks: 0 };
  match.shotStats = { home: { n: 0, sum: 0 }, away: { n: 0, sum: 0 } };
  match.events = [];
  match.lastGoalTeam = null;
  match.crowdExcitement = 0;
  resetTeams(match);
  resetBallToCentre(match.ball);
  // Home kicks off: the captain starts with the ball at the centre spot, so
  // the opening is not a race the nearer away forward always wins.
  const taker = match.players.find((p) => p.teamId === 'home' && p.role === 'ATT');
  taker.x = PITCH.x + PITCH.width / 2 - 26;
  taker.y = PITCH.y + PITCH.height / 2;
  match.ball.x = taker.x + 20;
  match.ball.y = taker.y;
  match.ball.owner = taker;
  taker.hasBall = true;
  taker.thinkTimer = 0.4;
  match.phase = PHASE.KICKOFF;
  match.phaseTimer = MATCH.kickoffPauseSeconds;
  match.banner = { text: 'KICK OFF', sub: 'Aurora FC vs Borealis United', timer: 1.4 };
}

export function kickoffReset(match, scoringTeam) {
  resetTeams(match);
  resetBallToCentre(match.ball);
  // The team that conceded restarts with the ball at the centre spot.
  const restartTeam = scoringTeam === 'home' ? 'away' : 'home';
  const taker = match.players.find((p) => p.teamId === restartTeam && p.role === 'ATT');
  taker.x = PITCH.x + PITCH.width / 2 - (restartTeam === 'home' ? 26 : -26);
  taker.y = PITCH.y + PITCH.height / 2;
  match.ball.x = taker.x + (restartTeam === 'home' ? 20 : -20);
  match.ball.y = taker.y;
  match.ball.owner = taker;
  taker.hasBall = true;
  match.phase = PHASE.KICKOFF;
  match.phaseTimer = MATCH.kickoffPauseSeconds;
}

export function pauseMatch(match) {
  if (match.phase === PHASE.PLAY || match.phase === PHASE.KICKOFF || match.phase === PHASE.GOAL) {
    match.phaseBeforePause = match.phase;
    match.phase = PHASE.PAUSED;
  }
}

export function resumeMatch(match) {
  if (match.phase === PHASE.PAUSED) match.phase = match.phaseBeforePause;
}

function onGoal(match, teamId) {
  if (teamId === 'home') match.scoreHome += 1;
  else match.scoreAway += 1;
  match.lastGoalTeam = teamId;
  const scorer = match.ball.lastTouch === teamId
    ? match.players.find((p) => p.hasBall) || null
    : null;
  match.goalScorer = scorer;
  const team = TEAMS[teamId];
  match.events.push({ type: 'goal', team: teamId, clock: match.clock });
  match.banner = {
    text: 'GOAL!',
    sub: `${team.name} — ${match.scoreHome} : ${match.scoreAway}`,
    timer: MATCH.goalCelebrationSeconds,
  };
  match.crowdExcitement = 1;
  match.phase = PHASE.GOAL;
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  return teamId;
}

function endMatch(match) {
  match.phase = PHASE.FULLTIME;
  match.phaseTimer = 0;
  const winner = match.scoreHome > match.scoreAway ? 'home' : match.scoreAway > match.scoreHome ? 'away' : null;
  match.banner = {
    text: winner ? `${TEAMS[winner].name} WIN${winner === 'home' ? '' : 'S'} THE CUP` : 'A DRAW UNDER THE LIGHTS',
    sub: `Full time — ${match.scoreHome} : ${match.scoreAway}`,
    timer: 0,
  };
  match.events.push({ type: 'fulltime', clock: 0 });
}

export function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function possessionPercent(match) {
  const total = match.stats.homePossession + match.stats.awayPossession;
  if (total <= 0) return 50;
  return Math.round((match.stats.homePossession / total) * 100);
}

// The controlled player: pass to the best teammate, shoot at the mouse, or
// tackle the carrier. Returns the action taken, for sounds and feedback.
export function controlledAction(match, input, shootTarget) {
  const p = match.controlled;
  if (!p || match.phase !== PHASE.PLAY) return null;
  if (input.pass && p.hasBall) {
    const mates = match.players.filter((m) => m.teamId === p.teamId && m !== p);
    const foes = match.players.filter((m) => m.teamId !== p.teamId);
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = (m.x - p.x) * (p.teamId === 'home' ? 1 : -1);
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < 50) continue;
      const score = forward * 2 - d * 0.5 + Math.random() * 20;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best) {
      const angle = Math.atan2(best.y - p.y, best.x - p.x);
      kickBall(match.ball, angle, PHYSICS.passSpeed, 10, p);
      p.hasBall = false;
      return 'pass';
    }
    return null;
  }
  if (input.shoot && p.hasBall) {
    const target = shootTarget || { x: PITCH.x + PITCH.width + 30, y: PITCH.y + PITCH.height / 2 };
    const angle = Math.atan2(target.y - p.y, target.x - p.x);
    kickBall(match.ball, angle, PHYSICS.shootSpeed, 170, p);
    p.hasBall = false;
    if (p.teamId === 'home') match.stats.homeShots += 1;
    else match.stats.awayShots += 1;
    return 'shoot';
  }
  if (input.shoot && !p.hasBall) {
    // No ball at my feet: a tackle on the carrier instead.
    const carrier = match.ball.owner;
    if (carrier && carrier.teamId !== p.teamId) {
      const stolen = stealBall(match.ball, p, carrier);
      if (stolen) {
        match.stats.tackles += 1;
        return 'tackle';
      }
    }
    return null;
  }
  return null;
}

export function updateMatch(match, input, dt) {
  if (match.banner && match.banner.timer > 0) {
    match.banner.timer -= dt;
    if (match.banner.timer <= 0) match.banner = null;
  }
  match.crowdExcitement = Math.max(0, match.crowdExcitement - dt * 0.25);

  if (match.phase === PHASE.MENU || match.phase === PHASE.FULLTIME || match.phase === PHASE.PAUSED) {
    return;
  }

  if (match.phase === PHASE.KICKOFF) {
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) match.phase = PHASE.PLAY;
    return;
  }

  if (match.phase === PHASE.GOAL) {
    match.phaseTimer -= dt;
    // The ball settles in the net while the crowd roars.
    if (match.phaseTimer <= 0) kickoffReset(match, match.lastGoalTeam);
    return;
  }

  // PHASE.PLAY
  match.clock -= dt;
  const carrier = match.ball.owner;
  if (carrier) {
    if (carrier.teamId === 'home') match.stats.homePossession += dt;
    else match.stats.awayPossession += dt;
  }

  // Idle tracking: any movement key, pass, shot or switch resets the clock.
  const move = input.moveVector();
  const userActive = move.x !== 0 || move.y !== 0 || input.pass || input.shoot || input.switch;
  match.idleTime = userActive ? 0 : match.idleTime + dt;

  // Controlled player: the user drives, or the auto-pilot does past 2 s idle.
  if (match.controlled && match.idleTime <= 2) {
    movePlayer(match.controlled, move.x, move.y, dt, input.isSprinting());
  }
  if (input.switch) {
    const next = nearestTeammateToBall(
      match.players.filter((p) => p.teamId === 'home'),
      match.ball,
      match.controlled,
    );
    if (next) match.controlled = next;
  }

  // Everyone else thinks for themselves — and the captain too, on auto-pilot.
  const onShot = (teamId, dist) => {
    if (teamId === 'home') match.stats.homeShots += 1;
    else match.stats.awayShots += 1;
    const s = match.shotStats[teamId];
    s.n += 1;
    s.sum += dist || 0;
  };
  for (const p of match.players) {
    if (p === match.controlled && match.idleTime <= 2) continue;
    const mates = match.players.filter((m) => m.teamId === p.teamId);
    const foes = match.players.filter((m) => m.teamId !== p.teamId);
    updateAIPlayer(p, match.ball, mates, foes, dt, onShot);
  }

  // AI tackles: a defender close to the carrier wins the ball back — but only
  // one attempt per window, so the carrier gets a real chance to pass or shoot.
  // The goalkeeper challenges too: otherwise a carrier could walk the ball
  // over the line while the keeper watches. The captain tackles on auto-pilot
  // too (past 2 s idle) — otherwise the nearest presser can be the captain,
  // standing on the ball carrier and never taking it.
  for (const p of match.players) {
    if (p === match.controlled && match.idleTime <= 2) continue;
    const c = match.ball.owner;
    if (c && c.teamId !== p.teamId && p.kickCooldown <= 0) {
      const d = Math.hypot(p.x - c.x, p.y - c.y);
      if (d < 26) {
        if (stealBall(match.ball, p, c)) match.stats.tackles += 1;
        p.kickCooldown = 0.8;
      }
    }
  }

  // Ball physics, blocks, and pickups.
  updateBall(match.ball, dt);
  const blocker = resolveBallBlocks(match.ball, match.players);
  if (blocker) {
    if (blocker.teamId === 'home') match.stats.homeBlocks += 1;
    else match.stats.awayBlocks += 1;
  }
  if (blocker && blocker.role === 'GK') match.lastBlock = blocker;
  resolveBallPickup(match.ball, match.players);
  dribbleBall(match.ball);

  const goal = checkGoal(match.ball);
  if (goal) {
    onGoal(match, goal);
    return;
  }

  if (match.clock <= 0) {
    match.clock = 0;
    endMatch(match);
  }
}
