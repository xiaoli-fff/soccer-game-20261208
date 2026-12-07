// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one
// stages a real match state with the game's own functions — a fresh kickoff,
// a shot rising at the goal, a goal celebration with the crowd on its feet,
// and a full-time result — and the renderer paints it, so the frame is what
// the game itself looks like at that moment, with the same seed every time.
import { PITCH } from './config.js';
import { addEvent, createMatch, resetKickoff, startMatch, startSecondHalf } from './match.js';
import { SCREEN_FULLTIME, SCREEN_PLAY } from './render.js';

const CENTRE_Y = PITCH.y + PITCH.h / 2;

/** The home striker, placed where a scene needs him. */
function striker(state) {
  return state.home.find((p) => p.num === 9 && p.onPitch);
}

function keeper(state, side) {
  return state[side].find((p) => p.role === 'GK' && p.onPitch);
}

function kickoffScene(state) {
  startMatch(state);
  return { screen: SCREEN_PLAY, best: 0 };
}

function attackScene(state) {
  startMatch(state);
  state.clockSec = 23 * 60 + 14;
  state.crowd = 0.72;
  const shooter = striker(state);
  shooter.x = 1006; shooter.y = 252;
  shooter.vx = 60; shooter.vy = -8;
  state.controlled = shooter;
  // The shot is already travelling: rising, on its way to the far post.
  const ball = state.ball;
  ball.owner = null;
  ball.x = 1092; ball.y = 238; ball.z = 12;
  ball.vx = 640; ball.vy = -38; ball.vz = 130;
  ball.lastTouch = 'home';
  ball.shotTeam = 'home';
  ball.lastShooter = shooter;
  // The Sharks' keeper dives across; a centre-back chases back.
  const gk = keeper(state, 'away');
  gk.x = PITCH.x + PITCH.w - 22; gk.y = CENTRE_Y - 26;
  const cb = state.away.find((p) => p.num === 4 && p.onPitch);
  cb.x = 1060; cb.y = 300;
  const winger = state.home.find((p) => p.num === 11 && p.onPitch);
  winger.x = 940; winger.y = 150;
  addEvent(state, "Beaumont shoots! The Thunderdome holds its breath.");
  state.stats.home.shots = 6;
  state.stats.home.onTarget = 3;
  state.stats.away.shots = 4;
  state.stats.home.passes = 148;
  state.stats.home.completed = 121;
  state.possession.home = 820;
  state.possession.away = 594;
  return { screen: SCREEN_PLAY, best: 2 };
}

function goalScene(state) {
  startMatch(state);
  state.clockSec = 23 * 60 + 41;
  state.score.home = 1;
  state.crowd = 1;
  const shooter = striker(state);
  shooter.x = 1088; shooter.y = CENTRE_Y - 6;
  state.controlled = shooter;
  // The ball is in the net, the crowd is on its feet, the banner is up.
  const ball = state.ball;
  ball.owner = null;
  ball.x = PITCH.x + PITCH.w + 8; ball.y = CENTRE_Y + 4; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.lastTouch = 'home';
  ball.lastShooter = shooter;
  state.celebrate = 2.6;
  state.celebrateText = "GOAL! C. Beaumont — Falcons 1 - 0 Sharks";
  state.scorers.push({ team: 'home', name: 'C. Beaumont', min: 24 });
  state.stats.home.shots = 7;
  state.stats.home.onTarget = 4;
  state.stats.home.passes = 152;
  state.stats.home.completed = 126;
  state.possession.home = 860;
  state.possession.away = 621;
  const gk = keeper(state, 'away');
  gk.x = PITCH.x + PITCH.w - 24; gk.y = CENTRE_Y + 34;
  addEvent(state, "GOAL 24' — C. Beaumont scores! Falcons 1 - 0 Sharks.");
  return { screen: SCREEN_PLAY, best: 2 };
}

function fulltimeScene(state) {
  startMatch(state);
  startSecondHalf(state);
  state.clockSec = 45 * 60;
  state.score.home = 2;
  state.score.away = 1;
  state.phase = 'fulltime';
  state.scorers = [
    { team: 'home', name: 'C. Beaumont', min: 24 },
    { team: 'away', name: 'A. Diallo', min: 57 },
    { team: 'home', name: 'T. Halvorsen', min: 81 },
  ];
  state.stats.home = { shots: 14, onTarget: 7, passes: 312, completed: 261, saves: 3 };
  state.stats.away = { shots: 9, onTarget: 4, passes: 268, completed: 212, saves: 5 };
  state.possession.home = 1620;
  state.possession.away = 1380;
  state.subsUsed = { home: 3, away: 3 };
  state.crowd = 0.85;
  resetKickoff(state, 'home');
  state.phase = 'fulltime';
  addEvent(state, "Full-time: Falcons 2 - 1 Sharks.");
  return { screen: SCREEN_FULLTIME, best: 2 };
}

/** Set `state` to the named scene and return the screen to draw and the best to show. */
export function stageShot(name, state) {
  if (name === 'attack') return attackScene(state);
  if (name === 'goal') return goalScene(state);
  if (name === 'fulltime') return fulltimeScene(state);
  return kickoffScene(state);
}
