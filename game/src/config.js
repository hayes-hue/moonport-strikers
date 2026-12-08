// Moonport Strikers — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle inside the logical area (goals sit on its left and right edges). */
export const PITCH = {
  left: 76,
  right: 1204,
  top: 104,
  bottom: 676,
  goalTop: 296,
  goalBottom: 424,
  goalDepth: 30,
};

/** A real match is two minutes of play, shown on the clock scaled to ninety minutes. */
export const MATCH = { seconds: 120, clockMinutes: 90, celebrationSeconds: 2.6 };

export const BALL = {
  radius: 9,
  friction: 0.55, // velocity kept per second is (1 - friction * dt) applied smoothly
  maxSpeed: 1180,
  dribbleOffset: 17,
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 252,
  sprintSpeed: 348,
  aiSpeed: 238,
  keeperSpeed: 300,
  reach: 26, // how close a player must be to play the ball
  kickCooldown: 0.28,
  tackleRange: 30,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 26, // per second while sprinting
  regen: 13, // per second while not sprinting
  tiredBelow: 30, // under this, sprint no longer helps
  tiredFactor: 0.82,
};

export const KICK = {
  passSpeed: 560,
  shootSpeed: 1020,
  clearSpeed: 760,
  aiPassSpeed: 520,
  aiShootSpeed: 940,
};

/** Formation slots as fractions of the pitch (x from own goal, y across), per role. */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.44, y: 0.50 },
  { role: 'FW', x: 0.62, y: 0.42 },
];

export const TEAMS = {
  home: { name: 'MOONPORT', short: 'MOO', kit: '#19c2b8', trim: '#e8fffd', shorts: '#0d5f5b' },
  away: { name: 'EMBER BAY', short: 'EMB', kit: '#ef6461', trim: '#fff3e8', shorts: '#7a2320' },
};

export const PALETTE = {
  backdrop: '#0b1526',
  grassA: '#2e8b57',
  grassB: '#278050',
  line: 'rgba(255,255,255,0.88)',
  board: '#101c33',
  boardEdge: '#2c4a7c',
  text: '#f2f6ff',
  muted: '#9db2d0',
  gold: '#f6c453',
  shadow: 'rgba(0,0,0,0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the last result is kept between visits (this browser only). */
export const LAST_KEY = 'moonport-strikers.last';
