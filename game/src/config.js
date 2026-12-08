// Aurora Cup — config.js
// One clear job: every tunable number, colour and name of the match lives here,
// so the rest of the game reads intent, not magic numbers.

export const PITCH = {
  width: 1040,
  height: 560,
  x: 120,
  y: 150,
  goalWidth: 150,
  goalDepth: 34,
  lineWidth: 3,
};

export const MATCH = {
  // A full match lasts two real minutes; the clock shows it as 02:00 -> 00:00.
  durationSeconds: 120,
  goalCelebrationSeconds: 3.2,
  kickoffPauseSeconds: 1.1,
  playersPerTeam: 5,
};

export const PHYSICS = {
  ballFriction: 0.985,
  ballStopSpeed: 6,
  ballRadius: 9,
  playerRadius: 15,
  playerBaseSpeed: 205,
  sprintMultiplier: 1.45,
  passSpeed: 520,
  shootSpeed: 760,
  tackleRadius: 34,
  postBounce: 0.62,
};

export const STAMINA = {
  max: 100,
  sprintDrainPerSecond: 34,
  regenPerSecond: 16,
  exhaustedBelow: 18,
};

// Original teams, kits and stadium — nothing borrowed from a commercial game.
export const TEAMS = {
  home: {
    id: 'home',
    name: 'Aurora FC',
    short: 'AUR',
    kit: '#f5c542',
    kitTrim: '#1c2436',
    socks: '#f5c542',
    attackDirection: 1,
  },
  away: {
    id: 'away',
    name: 'Borealis United',
    short: 'BOR',
    kit: '#2dd4bf',
    kitTrim: '#0f2a2e',
    socks: '#2dd4bf',
    attackDirection: -1,
  },
};

export const STADIUM = {
  name: 'Aurora Dome',
  tournament: 'Aurora Cup',
  round: 'Final',
};

// Premium stadium-night palette: deep aurora sky, gold + teal accents, glass HUD.
export const PALETTE = {
  skyTop: '#0a1030',
  skyMid: '#12224e',
  skyBottom: '#0b1f33',
  auroraGreen: '#34e39a',
  auroraTeal: '#2dd4bf',
  auroraViolet: '#8b7cf6',
  gold: '#f5c542',
  goldSoft: '#ffd97a',
  pitchLight: '#1d7a4a',
  pitchDark: '#17663e',
  pitchLine: 'rgba(255,255,255,0.85)',
  glass: 'rgba(10, 18, 38, 0.62)',
  glassBorder: 'rgba(255,255,255,0.22)',
  text: '#f4f7ff',
  muted: '#aab6d3',
  crowdA: '#ffcf5c',
  crowdB: '#5cc8ff',
  crowdC: '#ff7a9e',
  crowdD: '#9dff8a',
  // Goalkeeper kit: vivid magenta, distinct from both outfield kits.
  gkKit: '#e0218a',
  skinTones: ['#eec39a', '#c98d5f', '#8a5a3b', '#f0c8a0'],
};

export const FORMATION = {
  // Slots are fractions of the pitch, measured from the team's own goal.
  home: [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DEF', x: 0.26, y: 0.24 },
    { role: 'DEF', x: 0.26, y: 0.76 },
    { role: 'ATT', x: 0.58, y: 0.3 },
    { role: 'ATT', x: 0.58, y: 0.7 },
  ],
  away: [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DEF', x: 0.26, y: 0.24 },
    { role: 'DEF', x: 0.26, y: 0.76 },
    { role: 'ATT', x: 0.58, y: 0.3 },
    { role: 'ATT', x: 0.58, y: 0.7 },
  ],
};

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
