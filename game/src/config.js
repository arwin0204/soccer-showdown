// Soccer Showdown — pitch, teams and match constants.
// One job: every number that tunes the game lives here, so the rest of the
// code reads like rules instead of magic numbers.
export const CANVAS = { width: 1280, height: 720 };

// The pitch sits inside the stands; the HUD bar lives above it.
export const PITCH = {
  x: 70,
  y: 110,
  width: 1140,
  height: 500,
  goalDepth: 46,
  goalMouth: 170,
  centreCircle: 90,
};

export const MATCH = {
  // A full match lasts two minutes of play, then the whistle blows.
  durationSeconds: 120,
  // Seconds the game pauses on a goal before the next kickoff.
  goalPauseSeconds: 2.5,
  kickoffPauseSeconds: 1.2,
  // Penalty shootout: first to 3, then sudden death.
  penaltyTarget: 3,
  penaltyMaxRounds: 5,
};

export const BALL = {
  radius: 11,
  friction: 0.988,
  stopSpeed: 4,
  maxSpeed: 920,
  // How hard a kick is, in pixels per second.
  kickSpeed: 640,
  shootSpeed: 880,
  passSpeed: 520,
};

export const PLAYER = {
  radius: 17,
  // Base run speed; sprinting (Shift) is faster but drains stamina.
  speed: 235,
  sprintSpeed: 315,
  accel: 2100,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  // A player can only touch the ball again this long after kicking it.
  kickCooldown: 0.35,
  // How close the ball must be to be controlled or kicked.
  controlRadius: 34,
};

// Original teams: the Red Rockets attack left-to-right, the Blue Waves right-to-left.
export const TEAMS = [
  {
    id: 'red',
    name: 'MERAH',
    fullName: 'Red Rockets',
    kit: '#e23b3b',
    kitDark: '#9e1f1f',
    trim: '#ffffff',
    skin: '#f2c79b',
    attacksRight: true,
  },
  {
    id: 'blue',
    name: 'BIRU',
    fullName: 'Blue Waves',
    kit: '#2f6fe0',
    kitDark: '#1c4396',
    trim: '#ffffff',
    skin: '#8a5a3b',
    attacksRight: false,
  },
];

// 5-a-side formations, in pitch fractions (x along the attack, y across).
// Each row is [x, y] for goalkeeper, two defenders, two attackers.
export const FORMATIONS = {
  attackRight: [
    [0.04, 0.5],
    [0.24, 0.24],
    [0.24, 0.76],
    [0.52, 0.32],
    [0.52, 0.68],
  ],
  attackLeft: [
    [0.96, 0.5],
    [0.76, 0.24],
    [0.76, 0.76],
    [0.48, 0.32],
    [0.48, 0.68],
  ],
};

export const STEP = 1 / 60;
export const CROWD_ROWS = 3;
