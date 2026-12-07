// Constants, teams, formations, tactics, skill moves and shot types for
// Thunderstrike Volley, an original top-down 11v11 soccer game. Nothing here
// copies a commercial game: the clubs, players and ground are invented.
export const VIEW = { width: 1280, height: 480 };
export const STEP = 1 / 60;
/** Match seconds that pass per real second of play. */
export const MATCH_SPEED = 12;
export const HALF_SECONDS = 45 * 60;
export const BEST_KEY = 'thunderstrike-volley-best-goals';

/** The pitch, in the 1280x480 logical view. Stands sit above and below it. */
export const PITCH = { x: 40, y: 62, w: 1200, h: 386 };
export const GOAL_MOUTH = 112;
export const CROSSBAR_Z = 26;
export const PLAYER_R = 9;
export const BALL_R = 5;

export const HOME = {
  key: 'home', name: 'Ember Falcons', short: 'EMB',
  color: '#e63946', trim: '#ffffff', dark: '#8f1d27',
};
export const AWAY = {
  key: 'away', name: 'Azure Sharks', short: 'AZS',
  color: '#1d6fd1', trim: '#ffffff', dark: '#0f3d75',
};

/**
 * Outfield formation slots, as fractions of the pitch: x runs from a team's
 * own goal (0) toward the opponent's goal (1), y from the top touchline (0)
 * to the bottom (1). The goalkeeper is placed separately.
 */
export const FORMATIONS = {
  '4-4-2': {
    label: '4-4-2 Classic', line: 'Four at the back, two up top',
    slots: [
      { x: 0.18, y: 0.14 }, { x: 0.18, y: 0.38 }, { x: 0.18, y: 0.62 }, { x: 0.18, y: 0.86 },
      { x: 0.46, y: 0.11 }, { x: 0.46, y: 0.37 }, { x: 0.46, y: 0.63 }, { x: 0.46, y: 0.89 },
      { x: 0.74, y: 0.34 }, { x: 0.74, y: 0.66 },
    ],
  },
  '4-3-3': {
    label: '4-3-3 Attack', line: 'Three forwards stretch the defence',
    slots: [
      { x: 0.18, y: 0.14 }, { x: 0.18, y: 0.38 }, { x: 0.18, y: 0.62 }, { x: 0.18, y: 0.86 },
      { x: 0.45, y: 0.24 }, { x: 0.45, y: 0.50 }, { x: 0.45, y: 0.76 },
      { x: 0.76, y: 0.18 }, { x: 0.76, y: 0.50 }, { x: 0.76, y: 0.82 },
    ],
  },
  '3-5-2': {
    label: '3-5-2 Midfield', line: 'Five across the middle, wing-backs fly',
    slots: [
      { x: 0.18, y: 0.24 }, { x: 0.18, y: 0.50 }, { x: 0.18, y: 0.76 },
      { x: 0.44, y: 0.09 }, { x: 0.44, y: 0.30 }, { x: 0.44, y: 0.50 }, { x: 0.44, y: 0.70 }, { x: 0.44, y: 0.91 },
      { x: 0.74, y: 0.34 }, { x: 0.74, y: 0.66 },
    ],
  },
  '5-3-2': {
    label: '5-3-2 Fortress', line: 'Five at the back, hit on the break',
    slots: [
      { x: 0.16, y: 0.07 }, { x: 0.16, y: 0.28 }, { x: 0.16, y: 0.50 }, { x: 0.16, y: 0.72 }, { x: 0.16, y: 0.93 },
      { x: 0.45, y: 0.24 }, { x: 0.45, y: 0.50 }, { x: 0.45, y: 0.76 },
      { x: 0.74, y: 0.34 }, { x: 0.74, y: 0.66 },
    ],
  },
};
export const FORMATION_KEYS = Object.keys(FORMATIONS);

/** Tactics shift the whole shape: how far the team pushes up and presses. */
export const TACTICS = {
  attacking: { label: 'Attacking', line: 'High line, two press the ball', push: 0.13, pressers: 2, line: 0.58 },
  balanced: { label: 'Balanced', line: 'Hold shape, one presses', push: 0.05, pressers: 1, line: 0.5 },
  defensive: { label: 'Defensive', line: 'Drop deep, protect the box', push: -0.07, pressers: 1, line: 0.38 },
};
export const TACTIC_KEYS = Object.keys(TACTICS);

/** The five skill moves, each a real code path with its own trigger. */
export const SKILL_MOVES = [
  { key: 'stepover', name: 'Step-over', when: 'sprinting with the ball' },
  { key: 'cruyff', name: 'Cruyff Turn', when: 'slow with the ball' },
  { key: 'nutmeg', name: 'Nutmeg', when: 'a defender is tight on you' },
  { key: 'rainbow', name: 'Rainbow Flick', when: 'a defender closes from the front' },
  { key: 'knuckleball', name: 'Knuckleball Shot', when: 'shooting at full sprint' },
];

/** The three shot types: speed in px/s, loft in z px/s, and accuracy. */
export const SHOT_TYPES = {
  power: { name: 'Power Shot', speed: 720, loft: 150, spread: 26 },
  placed: { name: 'Placed Shot', speed: 520, loft: 40, spread: 8 },
  chip: { name: 'Chip Shot', speed: 470, loft: 330, spread: 14 },
};
export const PASS_SPEED = 440;

/** Squads: invented players. Ratings are 0-100 and drive pace and shooting. */
function squad(names) {
  return names.map(([name, num, role, pace, shoot, pass]) => ({ name, num, role, pace, shoot, pass }));
}

export const HOME_SQUAD = squad([
  ['M. Okafor', 1, 'GK', 62, 20, 55], ['J. Lindqvist', 2, 'RB', 78, 42, 70],
  ['K. Duarte', 4, 'CB', 72, 38, 66], ['S. Adeyemi', 5, 'CB', 74, 40, 64],
  ['L. Ferreira', 3, 'LB', 80, 45, 72], ['R. Tanaka', 6, 'CM', 76, 58, 84],
  ['D. Whitfield', 8, 'CM', 79, 62, 82], ['A. Novak', 7, 'RW', 88, 70, 76],
  ['P. Mensah', 11, 'LW', 90, 72, 74], ['C. Beaumont', 9, 'ST', 84, 88, 68],
  ['T. Halvorsen', 10, 'ST', 86, 86, 78],
]);
export const HOME_BENCH = squad([
  ['E. Kaur', 12, 'GK', 60, 18, 52], ['N. Petrov', 14, 'CB', 70, 36, 62],
  ['O. Strand', 15, 'CM', 75, 55, 78], ['F. Diallo', 16, 'RW', 87, 66, 70],
  ['H. Sato', 17, 'ST', 83, 82, 64], ['B. Osei', 18, 'LB', 77, 40, 68],
  ['G. Marchetti', 19, 'CM', 74, 57, 80],
]);
export const AWAY_SQUAD = squad([
  ['V. Rasmussen', 1, 'GK', 64, 20, 56], ['Y. Costa', 2, 'RB', 77, 40, 68],
  ['W. Osei', 4, 'CB', 73, 37, 63], ['Z. Novak', 5, 'CB', 71, 39, 65],
  ['I. Bergstrom', 3, 'LB', 79, 44, 70], ['Q. Almeida', 6, 'CM', 75, 56, 82],
  ['U. Fontaine', 8, 'CM', 78, 60, 80], ['X. Duarte', 7, 'RW', 87, 68, 74],
  ['E. Kowalski', 11, 'LW', 89, 70, 72], ['A. Diallo', 9, 'ST', 85, 87, 66],
  ['R. Lindgren', 10, 'ST', 84, 85, 76],
]);
export const AWAY_BENCH = squad([
  ['S. Weber', 12, 'GK', 61, 18, 50], ['T. Aydin', 14, 'CB', 69, 35, 60],
  ['K. Johansson', 15, 'CM', 74, 54, 76], ['L. Moreau', 16, 'LW', 86, 64, 68],
  ['J. Okafor', 17, 'ST', 82, 80, 62], ['D. Silva', 18, 'RB', 76, 38, 66],
  ['M. Eriksen', 19, 'CM', 73, 55, 78],
]);

/** Crowd palette: one seeded colour per spectator, drawn in the stands. */
export const CROWD_COLORS = ['#f4d35e', '#ee964b', '#f95738', '#e8e8e8', '#90be6d', '#4cc9f0', '#ff8fa3', '#ffd166'];
