// Sunset Strikers — the numbers every other module agrees on.
// One job: pitch geometry, team colours, match rules, player and ball tuning.

export const VIEW = { w: 1280, h: 720 };

// The pitch sits inside the stands so the crowd frames it on all sides.
export const PITCH = { x: 90, y: 110, w: 1100, h: 530 };
export const GOAL = { mouth: 150, depth: 26, post: 5 };

export const MATCH_SECONDS = 120; // a full match, short enough to finish in one sitting
export const COUNTDOWN_SECONDS = 3;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'SUNSET STRIKERS',
    short: 'SUN',
    color: '#f5a623', // amber shirts
    dark: '#b97a08',
    trim: '#fff3d6',
    keeper: '#e5484d',
    attacks: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'HARBOR BLUES',
    short: 'HAR',
    color: '#2f6fd0', // blue shirts
    dark: '#1d4c96',
    trim: '#dbeafe',
    keeper: '#22c55e',
    attacks: -1, // attacks the left-hand goal
  },
};

// Formation anchors as fractions of the pitch, measured from a team's own
// goal line. Five a side: keeper, two defenders, a midfielder, a striker.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.7, y: 0.5 },
];

export const NUMBERS = { GK: 1, DF: 4, MF: 8, FW: 9 };

export const PLAYER = {
  radius: 17,
  walkSpeed: 235,
  sprintSpeed: 305,
  dribbleFactor: 0.86, // carrying the ball is slower than running free
  accel: 2600,
  friction: 6.5,
  staminaDrain: 34, // per second of sprinting
  staminaRegen: 20, // per second while not sprinting
  staminaMinSprint: 12,
};

export const BALL = {
  radius: 13,
  friction: 1.15, // rolling drag, per second
  bounce: 0.62, // off walls and posts
  maxSpeed: 950,
  kickPower: 520, // a plain kick
  shotPower: 780, // a charged shot
  shotLift: 300, // how high a charged shot rises
  passPower: 470,
  gravity: 900, // pulls a rising ball back down
};
