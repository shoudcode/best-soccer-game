// Sunset Strikers — configuration.
// Every number the game uses lives here, so tuning is a single edit.

export const W = 1280;
export const H = 720;

// The pitch and the stands around it.
export const PITCH = { x: 96, y: 72, w: 1088, h: 576 };
export const STAND_TOP = { y: 0, h: 60 };
export const STAND_BOT = { y: 660, h: 60 };
export const BOARD_L = { x: 6, w: 82 };
export const BOARD_R = { x: 1192, w: 82 };

// Goal mouths, centred on the pitch middle line. The net hangs behind each line.
export const GOAL = { top: 288, bottom: 432, cy: 360, depth: 26, postR: 5, crossZ: 40 };

// Entities.
export const BALL_R = 11;
export const PLAYER_R = 15;
export const MATCH_SECONDS = 120;

// Teams. SUN attacks right (+1), HAR attacks left (-1).
export const TEAMS = {
  SUN: { key: 'SUN', name: 'SUNSET STRIKERS', color: '#f6a821', dark: '#b97a08', gk: '#e5484d', attack: 1 },
  HAR: { key: 'HAR', name: 'HARBOR BLUES', color: '#3b82f6', dark: '#1d4ed8', gk: '#22a06b', attack: -1 },
};

// Formation home spots, as fractions of the pitch, for a team attacking right.
// HAR mirrors the x fraction. GK, two defenders, one midfielder, one forward.
export const FORMATION = [
  { num: 1, role: 'GK', fx: 0.05, fy: 0.5 },
  { num: 4, role: 'DF', fx: 0.26, fy: 0.22 },
  { num: 5, role: 'DF', fx: 0.26, fy: 0.78 },
  { num: 8, role: 'MF', fx: 0.48, fy: 0.35 },
  { num: 9, role: 'FW', fx: 0.66, fy: 0.5 },
];

// Sponsor boards, two per side, drawn vertically.
export const BOARDS = [
  { side: 'L', top: true, text: 'SUNSET COLA', bg: '#c0392b' },
  { side: 'L', top: false, text: 'GOLDEN HOUR CUP', bg: '#d98a04' },
  { side: 'R', top: true, text: 'HARBOUR FERRY', bg: '#1d4ed8' },
  { side: 'R', top: false, text: 'MAKEFUN FC', bg: '#1e9e5a' },
];

export const COLORS = {
  pitchA: '#42b354',
  pitchB: '#379e45',
  line: 'rgba(255,255,255,0.92)',
  stand: '#101a33',
  boardEdge: '#0b1226',
  crowd: ['#e8b4b8', '#f5d9a8', '#a8c8f5', '#c9f5c0', '#f5a8c8', '#d8d8d8', '#f5c86e', '#9fd8f5'],
  scoreBg: 'rgba(8,12,28,0.93)',
  banner: '#ffd23f',
  ball: '#f8f8f8',
};
