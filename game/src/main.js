// Aurora Cup — main.js
// One clear job: wire the match, the input, the sound and the renderer into a
// game loop — and stage deterministic scenes (?shot=menu|play|goal|end) so the
// screenshots show the real game at its best.

import { makeMatch, startMatch, updateMatch, controlledAction, pauseMatch, resumeMatch, PHASE } from './match.js';
import { makeInput } from './input.js';
import { renderGame, spawnConfetti } from './render.js';
import { ensureAudio, playKick, playPass, playWhistle, playGoalCheer, playClick, playSave } from './audio.js';
import { PITCH, TEAMS } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const match = makeMatch();
// Debug handle for play-testing (read the score, clock and phase from the
// console); it changes nothing about the game.
window.__aurora = match;
const input = makeInput(canvas);
let lastTime = performance.now();
let elapsed = 0;
let lastGoalCount = 0;
let whistleBlown = false;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function shootTarget() {
  if (!input.mouseInCanvas) return null;
  return { x: input.mouseX, y: input.mouseY };
}

// Deterministic scenes for screenshots: each one is the real game, staged by
// the game's own state — menu, a live mid-match moment, a goal celebration,
// and the full-time result.
function stageScene(match, scene) {
  if (scene === 'play') {
    startMatch(match);
    match.phase = PHASE.PLAY;
    match.clock = 83;
    match.scoreHome = 1;
    match.scoreAway = 0;
    match.ball.owner = null;
    match.ball.x = PITCH.x + PITCH.width * 0.62;
    match.ball.y = PITCH.y + PITCH.height * 0.42;
    match.ball.vx = 260;
    match.ball.vy = 90;
    const striker = match.players.find((p) => p.teamId === 'home' && p.role === 'ATT' && p.index === 4);
    striker.x = match.ball.x - 40;
    striker.y = match.ball.y + 26;
    match.controlled = striker;
    match.stats.homeShots = 4;
    match.stats.awayShots = 2;
    match.stats.homePossession = 52;
    match.stats.awayPossession = 48;
  } else if (scene === 'goal') {
    startMatch(match);
    match.phase = PHASE.GOAL;
    match.phaseTimer = 99;
    match.clock = 47;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.lastGoalTeam = 'home';
    match.ball.x = PITCH.x + PITCH.width + 18;
    match.ball.y = PITCH.y + PITCH.height / 2 - 12;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.banner = { text: 'GOAL!', sub: 'Aurora FC — 2 : 1', timer: 99 };
    match.crowdExcitement = 1;
    match.stats.homeShots = 6;
    match.stats.awayShots = 3;
    spawnConfetti(PITCH.x + PITCH.width * 0.8, PITCH.y + PITCH.height / 2, [TEAMS.home.kit, '#ffffff', TEAMS.away.kit], 90);
  } else if (scene === 'end') {
    startMatch(match);
    match.phase = PHASE.FULLTIME;
    match.clock = 0;
    match.scoreHome = 2;
    match.scoreAway = 1;
    match.stats.homeShots = 7;
    match.stats.awayShots = 4;
    match.stats.homePossession = 58;
    match.stats.awayPossession = 42;
    match.stats.tackles = 9;
  }
  // 'menu' and anything else: the title screen the match opens on.
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  const q = input.consume();
  const frameInput = {
    moveVector: () => input.moveVector(),
    isSprinting: () => input.isSprinting(),
    pass: q.pass,
    shoot: q.shoot,
    switch: q.switch,
    pause: q.pause,
    restart: q.restart,
    anyKey: q.anyKey,
  };

  // Menu: any key or click kicks off.
  if (match.phase === PHASE.MENU && (q.anyKey || q.shoot)) {
    ensureAudio();
    playClick();
    startMatch(match);
    playWhistle(1);
    setStatus('Aurora Cup final: Aurora FC versus Borealis United. Kick off!');
  } else if (match.phase === PHASE.FULLTIME && q.restart) {
    ensureAudio();
    playClick();
    startMatch(match);
    playWhistle(1);
  } else if (q.pause) {
    if (match.phase === PHASE.PAUSED) resumeMatch(match);
    else pauseMatch(match);
  } else if (q.restart && match.phase !== PHASE.MENU) {
    startMatch(match);
    playWhistle(1);
  }

  if (match.phase === PHASE.PLAY) {
    // Aim follows the mouse so a shot goes where the player points.
    match.aim = shootTarget();
    const action = controlledAction(match, frameInput, match.aim);
    if (action === 'pass') playPass();
    if (action === 'shoot') playKick(1);
    if (action === 'tackle') playKick(0.6);
  }

  const goalsNow = match.scoreHome + match.scoreAway;
  const wasGoalPhase = match.phase === PHASE.GOAL;
  // Keep the celebration raining while the crowd roars.
  if (match.phase === PHASE.GOAL) {
    spawnConfetti(
      PITCH.x + PITCH.width * (0.5 + Math.random() * 0.4),
      PITCH.y + Math.random() * 120,
      [TEAMS.home.kit, '#ffffff', TEAMS.away.kit],
      4,
    );
  }
  updateMatch(match, frameInput, dt);
  if (match.phase === PHASE.GOAL && !wasGoalPhase) {
    playGoalCheer();
    spawnConfetti(PITCH.x + PITCH.width * 0.82, PITCH.y + PITCH.height / 2, [TEAMS.home.kit, '#ffffff', TEAMS.away.kit], 110);
    setStatus(`Goal! ${match.scoreHome}–${match.scoreAway}.`);
  }
  if (goalsNow !== lastGoalCount) lastGoalCount = goalsNow;
  if (match.phase === PHASE.FULLTIME && !whistleBlown) {
    whistleBlown = true;
    playWhistle(3);
    setStatus(`Full time: Aurora FC ${match.scoreHome}, Borealis United ${match.scoreAway}.`);
  }
  if (match.phase !== PHASE.FULLTIME) whistleBlown = false;

  renderGame(ctx, match, elapsed);
  requestAnimationFrame(frame);
}

function resizeCanvas() {
  // The game draws at a fixed 1280x800 and the canvas scales to the window.
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(800 * scale)}px`;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const params = new URLSearchParams(window.location.search);
match.clockOverride = Number(params.get('clock')) || 0;
const shot = params.get('shot');
if (shot) stageScene(match, shot);
setStatus('Aurora Cup: a five-a-side soccer final. Press Enter or click to kick off.');
requestAnimationFrame(frame);
