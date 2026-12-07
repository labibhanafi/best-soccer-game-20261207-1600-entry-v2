// Senja Strikers — tuning constants. One place for every number the
// match is built from, so a balance change never means hunting through code.
export const VIEW = { width: 1280, height: 800 };

// The pitch sits inside the canvas with stands above and below it.
export const PITCH = {
  x: 70, y: 132, width: 1140, height: 560,
  goalDepth: 34, goalMouth: 190, // mouth height in pitch units
  lineWidth: 4,
};

export const MATCH = {
  durationSeconds: 120, // a two-minute dusk derby
  kickoffCountdownMs: 900,
  goalCelebrationMs: 2600,
};

export const TEAMS = {
  ember: {
    name: 'EMBER', full: 'Ember FC', short: 'EMB',
    shirt: '#ff5a1f', shirtDark: '#c23a08', shorts: '#2b1a12',
    socks: '#ff8a3d', skin: '#f2c79b', accent: '#ffd23d',
  },
  tide: {
    name: 'TIDE', full: 'Tide FC', short: 'TDE',
    shirt: '#0fb5c9', shirtDark: '#077d8c', shorts: '#0b2530',
    socks: '#7fe7f2', skin: '#8a5a3b', accent: '#b8fff4',
  },
};

// Formation spots (fractions of pitch width/height), Ember attacks right.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'FW', x: 0.47, y: 0.34 },
  { role: 'FW', x: 0.47, y: 0.66 },
];

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 305,
  accel: 1500,
  friction: 0.86,
  staminaMax: 100,
  sprintDrain: 34,   // per second while sprinting
  staminaRegen: 22,   // per second while not sprinting
  tiredBelow: 25,     // below this, speed and shots suffer
  kickPower: 560,
  passPower: 430,
  shootPower: 880,
  controlRadius: 30,  // how close a player must be to trap the ball
  tackleRadius: 26,
};

export const BALL = {
  radius: 9,
  friction: 0.985,      // per frame at 60fps, scaled by dt
  stopSpeed: 12,
  maxRise: 46,          // pixels a hard shot can climb
  crossbarHeight: 30,   // a shot higher than this sails over the bar
};

export const AI = {
  pressRadius: 150,     // an opponent this close to the carrier presses
  supportDistance: 170, // teammates keep this far apart while attacking
  shootRange: 330,      // inside this, the AI will try a shot
  passCooldownMs: 900,
  decideEveryMs: 140,   // AI re-picks its plan this often
};

export const CROWD = { rows: 3, cols: 46, dotRadius: 4 };
