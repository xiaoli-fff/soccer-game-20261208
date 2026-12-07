// The match itself: clock, halves, goals, restarts, substitutions, stamina,
// skill moves, crowd excitement and the event feed. One fixed-step update
// drives the ball, the human's player and the AI, and reports what happened.
import {
  BALL_R, CROSSBAR_Z, GOAL_MOUTH, HALF_SECONDS, MATCH_SPEED, PITCH, PLAYER_R, STEP,
} from './config.js';
import { buildTeams, placeFormation } from './teams.js';
import { updateAi, choosePassTarget } from './ai.js';
import {
  ballSpeed, clamp, collectorFor, dist, keepOnPitch, kickBall, movePlayer, passTo, shootAtGoal, stepBall,
} from './physics.js';
import { TACTICS } from './config.js';

const CENTRE_Y = PITCH.y + PITCH.h / 2;

/** A fresh match, on the title screen, Falcons to kick off. */
export function createMatch(random) {
  const teams = buildTeams('4-4-2', '4-3-3', 1);
  const state = {
    random,
    phase: 'title',
    half: 1,
    clockSec: 0,
    attackDir: 1,
    homeFormation: '4-4-2',
    homeTactic: 'balanced',
    awayFormation: '4-3-3',
    awayTactic: 'balanced',
    home: teams.home,
    away: teams.away,
    homeBench: teams.homeBench,
    awayBench: teams.awayBench,
    ball: { x: PITCH.x + PITCH.w / 2, y: CENTRE_Y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home', passTeam: null, shotTeam: null, wobble: 0, heldSince: 0 },
    controlled: null,
    score: { home: 0, away: 0 },
    celebrate: 0,
    celebrateText: '',
    deadBall: 0,
    deadBallText: '',
    nextKickoff: 'home',
    events: [],
    stats: {
      home: { shots: 0, onTarget: 0, passes: 0, completed: 0, saves: 0 },
      away: { shots: 0, onTarget: 0, passes: 0, completed: 0, saves: 0 },
    },
    possession: { home: 0, away: 0 },
    crowd: 0.3,
    time: 0,
    scorers: [],
    subsUsed: { home: 0, away: 0 },
    sound: null,
  };
  state.noteShot = (player, type, name) => {
    state.stats[player.team].shots += 1;
    state.ball.shotTeam = player.team;
  };
  state.notePass = (player, target, completed) => {
    state.stats[player.team].passes += 1;
    void target;
    void completed;
  };
  resetKickoff(state, 'home');
  state.controlled = state.ball.owner;
  return state;
}

/** The match minute, 1-90 across both halves. */
export function minuteOf(state) {
  return Math.floor(state.clockSec / 60) + (state.half === 2 ? 45 : 0) + 1;
}

export function clockString(state) {
  const total = Math.floor(state.clockSec);
  const mm = String(Math.floor(total / 60) + (state.half === 2 ? 45 : 0)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function addEvent(state, text) {
  state.events.push({ min: minuteOf(state), text });
  if (state.events.length > 40) state.events.shift();
}

/** Put both sides on their formation slots for a kickoff. */
export function resetKickoff(state, teamKey) {
  const homePush = TACTICS[state.homeTactic].push;
  const awayPush = TACTICS[state.awayTactic].push;
  placeFormation(state.home, 'home', state.homeFormation, state.attackDir, homePush);
  placeFormation(state.away, 'away', state.awayFormation, -state.attackDir, awayPush);
  const ball = state.ball;
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = CENTRE_Y;
  ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.wobble = 0;
  ball.lastTouch = teamKey;
  ball.passTeam = null;
  ball.shotTeam = null;
  const kickers = teamKey === 'home' ? state.home : state.away;
  const kicker = kickers.find((p) => p.num === 10 && p.onPitch) ?? kickers.find((p) => p.role === 'ST' && p.onPitch);
  ball.owner = kicker ?? kickers[0];
  ball.heldSince = state.time;
  // The kicker stands at the centre spot, on the ball — not on his formation slot.
  if (ball.owner) {
    ball.owner.x = PITCH.x + PITCH.w / 2 - 16;
    ball.owner.y = CENTRE_Y + 10;
    ball.owner.vx = 0;
    ball.owner.vy = 0;
  }
  state.celebrate = 0;
  state.deadBall = 0;
  state.nextKickoff = teamKey;
}

/** Start the match from the title screen. */
export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.half = 1;
  state.clockSec = 0;
  state.attackDir = 1;
  state.events = [];
  state.scorers = [];
  state.subsUsed = { home: 0, away: 0 };
  state.stats = {
    home: { shots: 0, onTarget: 0, passes: 0, completed: 0, saves: 0 },
    away: { shots: 0, onTarget: 0, passes: 0, completed: 0, saves: 0 },
  };
  state.possession = { home: 0, away: 0 };
  state.crowd = 0.3;
  resetKickoff(state, 'home');
  state.phase = 'play';
  addEvent(state, 'Kick-off! Falcons vs Sharks is under way.');
  state.sound?.play('whistle');
}

/** Three fresh legs at half-time, for each side, lowest stamina off. */
export function doSubstitutions(state) {
  for (const side of ['home', 'away']) {
    const players = state[side];
    const bench = state[`${side}Bench`];
    const tired = [...players]
      .filter((p) => p.onPitch && p.role !== 'GK')
      .sort((a, b) => a.stamina - b.stamina)
      .slice(0, 3);
    let used = 0;
    for (const out of tired) {
      const sub = bench.find((b) => !b.onPitch);
      if (!sub) break;
      const index = players.indexOf(out);
      const fresh = {
        team: side, id: `${side}-sub-${used}`, name: sub.name, num: sub.num,
        role: sub.role, pace: sub.pace, shoot: sub.shoot, pass: sub.pass,
        x: out.x, y: out.y, homeX: out.homeX, homeY: out.homeY,
        vx: 0, vy: 0, stamina: 100, sprinting: false, onPitch: true,
        skillCooldown: 0, stumble: 0,
      };
      players[index] = fresh;
      sub.onPitch = true;
      used += 1;
      addEvent(state, `Sub: ${out.name} off, ${sub.name} on (${minuteOf(state)}')`);
    }
    state.subsUsed[side] = used;
  }
}

function endHalf(state) {
  if (state.half === 1) {
    state.phase = 'halftime';
    addEvent(state, `Half-time: Falcons ${state.score.home} - ${state.score.away} Sharks.`);
    doSubstitutions(state);
    state.sound?.play('whistle');
  } else {
    state.phase = 'fulltime';
    addEvent(state, `Full-time: Falcons ${state.score.home} - ${state.score.away} Sharks.`);
    state.sound?.play('whistle');
    state.sound?.play('whistle');
  }
}

/** Start the second half: ends swap, the Sharks kick off. */
export function startSecondHalf(state) {
  state.half = 2;
  state.clockSec = 0;
  state.attackDir = -1;
  resetKickoff(state, 'away');
  state.phase = 'play';
  addEvent(state, 'Second half under way — ends swapped.');
  state.sound?.play('whistle');
}

function goalScored(state, scoringTeam, scorer) {
  state.score[scoringTeam] += 1;
  state.scorers.push({ team: scoringTeam, name: scorer ? scorer.name : 'Unknown', min: minuteOf(state) });
  if (state.ball.shotTeam === scoringTeam) state.stats[scoringTeam].onTarget += 1;
  state.celebrate = 3.2;
  state.celebrateText = `GOAL! ${scorer ? scorer.name : ''} — Falcons ${state.score.home} - ${state.score.away} Sharks`;
  state.crowd = 1;
  addEvent(state, `GOAL ${minuteOf(state)}' — ${scorer ? scorer.name : 'Unknown'} scores! Falcons ${state.score.home} - ${state.score.away} Sharks.`);
  state.nextKickoff = scoringTeam === 'home' ? 'away' : 'home';
  state.sound?.play('goal');
}

/** Restart after a dead ball: throw-in, goal kick or corner, ball placed. */
function restartDeadBall(state, kind, teamKey, x, y) {
  const ball = state.ball;
  ball.x = clamp(x, PITCH.x + 4, PITCH.x + PITCH.w - 4);
  ball.y = clamp(y, PITCH.y + 4, PITCH.y + PITCH.h - 4);
  ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.wobble = 0;
  ball.owner = null;
  ball.lastTouch = teamKey;
  ball.passTeam = null;
  ball.shotTeam = null;
  const takers = teamKey === 'home' ? state.home : state.away;
  const taker = [...takers].filter((p) => p.onPitch && p.role !== 'GK')
    .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[0];
  if (taker) {
    taker.x = clamp(ball.x + (teamKey === 'home' ? -14 : 14) * (kind === 'corner' ? 0.5 : 1), PITCH.x, PITCH.x + PITCH.w);
    taker.y = ball.y;
  }
  state.deadBall = 0.9;
  state.deadBallText = kind === 'throw' ? 'Throw-in' : kind === 'corner' ? 'Corner' : 'Goal kick';
  state.deadBallTeam = teamKey;
  state.deadBallTaker = taker ?? null;
}

/** The goalkeeper smothers a fast shot on target. */
function keeperSave(state, keeper) {
  const ball = state.ball;
  ball.owner = keeper;
  ball.heldSince = state.time;
  ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0; ball.wobble = 0;
  ball.lastTouch = keeper.team;
  ball.shotTeam = null;
  state.stats[keeper.team].saves += 1;
  addEvent(state, `Saved! ${keeper.name} smothers the shot (${minuteOf(state)}').`);
  state.crowd = Math.min(1, state.crowd + 0.35);
  state.sound?.play('save');
}

/**
 * One of the five skill moves, picked by the situation: sprinting gives a
 * step-over, a tight defender a nutmeg, a closing defender a rainbow flick,
 * anything else a Cruyff turn. Shooting at full sprint is the knuckleball.
 */
export function doSkillMove(state, player) {
  if (!state.ball.owner || state.ball.owner !== player || player.skillCooldown > 0) return;
  const foes = player.team === 'home' ? state.away : state.home;
  let nearest = null;
  let nearestD = Infinity;
  for (const foe of foes) {
    const d = dist(foe.x, foe.y, player.x, player.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = foe;
    }
  }
  const ball = state.ball;
  const dir = player.team === 'home' ? state.attackDir : -state.attackDir;
  player.skillCooldown = 1.6;
  if (player.sprinting && nearestD < 70) {
    // Step-over: burst past, the defender stumbles.
    player.vx += dir * 160;
    player.vy += (state.random() - 0.5) * 120;
    if (nearest) nearest.stumble = 0.8;
    addEvent(state, `${player.name} — Step-over! (${minuteOf(state)}')`);
    state.sound?.play('skill');
  } else if (nearestD < 22 && nearest) {
    // Nutmeg: the ball goes through the defender's legs.
    kickBall(ball, player, player.x + dir * 90, player.y + (state.random() - 0.5) * 30, 320, 0);
    ball.lastTouch = player.team;
    addEvent(state, `${player.name} — Nutmeg! (${minuteOf(state)}')`);
    state.sound?.play('skill');
  } else if (nearestD < 55 && nearest) {
    // Rainbow flick: the ball pops over the closing defender.
    kickBall(ball, player, player.x + dir * 70, player.y, 300, 300);
    ball.lastTouch = player.team;
    addEvent(state, `${player.name} — Rainbow Flick! (${minuteOf(state)}')`);
    state.sound?.play('skill');
  } else {
    // Cruyff turn: drag the ball behind and spin away.
    kickBall(ball, player, player.x - dir * 40, player.y + (player.y < CENTRE_Y ? 30 : -30), 220, 0);
    ball.lastTouch = player.team;
    addEvent(state, `${player.name} — Cruyff Turn! (${minuteOf(state)}')`);
    state.sound?.play('skill');
  }
}

/** Shoot for the human's controlled player; sprinting makes it a knuckleball. */
export function humanShoot(state, player, type, aimDy) {
  const goalX = player.team === 'home'
    ? (state.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x)
    : (state.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w);
  const targetY = CENTRE_Y + clamp(aimDy, -1, 1) * 42;
  const knuckle = player.sprinting && type === 'power';
  const name = shootAtGoal(state.ball, player, goalX, targetY, type, state.random);
  state.noteShot(player, type, name);
  if (knuckle) {
    state.ball.wobble = 0.7;
    addEvent(state, `${player.name} — Knuckleball Shot! (${minuteOf(state)}')`);
  }
  state.ball.lastTouch = player.team;
  state.sound?.play('kick');
}

/** Pass for the human's controlled player, toward the keys or a click. */
export function humanPass(state, player, wantX, wantY, click) {
  const target = click
    ? [...(player.team === 'home' ? state.home : state.away)]
      .filter((p) => p !== player && p.onPitch)
      .sort((a, b) => dist(a.x, a.y, click.x, click.y) - dist(b.x, b.y, click.x, click.y))[0]
    : choosePassTarget(state, player, wantX, wantY);
  if (target) {
    passTo(state.ball, player, target);
    state.notePass(player, target, true);
  } else {
    const dir = player.team === 'home' ? state.attackDir : -state.attackDir;
    kickBall(state.ball, player, player.x + dir * 220, player.y + wantY * 120, 430, 0);
    state.notePass(player, null, false);
  }
  state.ball.lastTouch = player.team;
  state.sound?.play('kick');
}

/** The nearest home outfield player to the ball, for control switching. */
function nearestHomeToBall(state) {
  let best = null;
  let bestD = Infinity;
  for (const player of state.home) {
    if (!player.onPitch || player.role === 'GK') continue;
    const d = dist(player.x, player.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}

/** Stamina: sprinting drains it, everything else slowly refills it. */
function updateStamina(state, dt) {
  for (const player of [...state.home, ...state.away]) {
    if (!player.onPitch) continue;
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - 13 * dt);
    else player.stamina = Math.min(100, player.stamina + 4.5 * dt);
    if (player.skillCooldown > 0) player.skillCooldown -= dt;
  }
}

/**
 * One fixed step. `input` carries the human's direction, sprint, one-shot
 * actions and clicks; the world, the AI and the ball all move here.
 */
export function stepMatch(state, input, dt = STEP) {
  if (state.phase !== 'play') return;
  state.time += dt;

  if (state.celebrate > 0) {
    state.celebrate -= dt;
    state.crowd = Math.max(0.55, state.crowd - dt * 0.12);
    if (state.celebrate <= 0) resetKickoff(state, state.nextKickoff);
    return;
  }
  if (state.deadBall > 0) {
    state.deadBall -= dt;
    if (state.deadBall <= 0 && state.deadBallTaker) {
      state.ball.owner = state.deadBallTaker;
      state.ball.heldSince = state.time;
      state.deadBallTaker = null;
    }
    return;
  }

  state.clockSec += dt * MATCH_SPEED;
  if (state.clockSec >= HALF_SECONDS) {
    state.clockSec = HALF_SECONDS;
    endHalf(state);
    return;
  }

  const ball = state.ball;
  const carrier = ball.owner;

  // The human's player: move, pass, shoot, skill, switch.
  const controlled = state.controlled;
  if (controlled && controlled.onPitch) {
    const sprinting = input.sprint && controlled.stamina > 18;
    const dx = input.dx;
    const dy = input.dy;
    const moving = dx !== 0 || dy !== 0;
    const tx = controlled.x + dx * 60;
    const ty = controlled.y + dy * 60;
    movePlayer(controlled, tx, ty, dt, sprinting && moving);
    if (!moving) {
      controlled.vx *= 0.85;
      controlled.vy *= 0.85;
    }
    keepOnPitch(controlled);
    if (input.takePass && carrier === controlled) humanPass(state, controlled, dx, dy, input.takeClick);
    if (input.takeShoot && carrier === controlled) humanShoot(state, controlled, input.takeShoot, dy);
    if (input.takeSkill) doSkillMove(state, controlled);
    if (input.takeSwitch) {
      const next = nearestHomeToBall(state);
      if (next && next !== controlled) state.controlled = next;
    }
  }

  updateAi(state, dt, state.random);
  updateStamina(state, dt);

  // The ball: dribbled, or loose and flying.
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + owner.vx * 0.05;
    ball.y = owner.y + owner.vy * 0.05;
    ball.z = 0;
    state.possession[owner.team] += dt;
    // A close defender can nick it away — but not in the first moment after
    // the carrier wins it, so a first touch always gets a chance.
    const foes = owner.team === 'home' ? state.away : state.home;
    for (const foe of foes) {
      if (!foe.onPitch || foe.stumble > 0) continue;
      if (dist(foe.x, foe.y, owner.x, owner.y) < 12 && state.time - (ball.heldSince ?? 0) > 1.2 && state.random() < dt * 0.6) {
        kickBall(ball, owner, owner.x + (state.random() - 0.5) * 60, owner.y + (state.random() - 0.5) * 60, 120, 0);
        ball.lastTouch = foe.team;
        break;
      }
    }
  } else {
    stepBall(ball, dt);
    if (ball.wobble > 0) {
      ball.wobble -= dt;
      ball.y += Math.sin(state.time * 26) * 30 * dt;
    }
    // A goalkeeper smothers a fast shot on target.
    for (const side of ['home', 'away']) {
      const keeper = state[side].find((p) => p.role === 'GK' && p.onPitch);
      if (!keeper) continue;
      const goalX = side === 'home'
        ? (state.attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w)
        : (state.attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x);
      const headingHere = (ball.vx > 300 && goalX > PITCH.x + PITCH.w / 2) || (ball.vx < -300 && goalX < PITCH.x + PITCH.w / 2);
      if (headingHere && dist(keeper.x, keeper.y, ball.x, ball.y) < 19 && ball.z < CROSSBAR_Z) {
        if (state.ball.shotTeam && state.ball.shotTeam !== side) state.stats[state.ball.shotTeam].onTarget += 1;
        keeperSave(state, keeper);
        break;
      }
    }
    // The goal line: in the mouth and under the bar is a goal.
    if (ball.owner === null && (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.w)) {
      const inMouth = Math.abs(ball.y - CENTRE_Y) < GOAL_MOUTH / 2;
      const attackingRight = ball.x > PITCH.x + PITCH.w;
      if (inMouth && ball.z < CROSSBAR_Z) {
        const scoring = (attackingRight === (state.attackDir === 1)) ? 'home' : 'away';
        const scorer = ball.lastShooter ?? null;
        goalScored(state, scoring, scorer);
        return;
      }
      const last = ball.lastTouch;
      const attackTeam = attackingRight === (state.attackDir === 1) ? 'home' : 'away';
      if (last === attackTeam) {
        restartDeadBall(state, 'goalkick', attackTeam === 'home' ? 'away' : 'home', attackingRight ? PITCH.x + PITCH.w - 60 : PITCH.x + 60, CENTRE_Y);
      } else {
        restartDeadBall(state, 'corner', attackTeam, attackingRight ? PITCH.x + PITCH.w - 8 : PITCH.x + 8, ball.y < CENTRE_Y ? PITCH.y + 8 : PITCH.y + PITCH.h - 8);
      }
      return;
    }
    // The touchlines: a throw-in to the other side.
    if (ball.owner === null && (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.h)) {
      const other = ball.lastTouch === 'home' ? 'away' : 'home';
      restartDeadBall(state, 'throw', other, ball.x, ball.y < PITCH.y ? PITCH.y + 6 : PITCH.y + PITCH.h - 6);
      return;
    }
    // Someone collects the loose ball.
    const collector = collectorFor(ball, [...state.home, ...state.away]);
    if (collector) {
      if (ball.passTeam && collector.team === ball.passTeam) state.stats[collector.team].completed += 1;
      ball.passTeam = null;
      ball.lastKicker = null;
      ball.owner = collector;
      ball.heldSince = state.time;
      ball.lastTouch = collector.team;
      ball.shotTeam = null;
      ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    }
  }

  // Control follows the ball: the owner when the Falcons have it, else the
  // nearest Falcon, with a little hysteresis so it does not flicker.
  if (ball.owner && ball.owner.team === 'home') {
    state.controlled = ball.owner;
  } else if (!ball.owner || ball.owner.team === 'away') {
    const nearest = nearestHomeToBall(state);
    if (nearest && (!state.controlled || dist(nearest.x, nearest.y, ball.x, ball.y) < dist(state.controlled.x, state.controlled.y, ball.x, ball.y) - 40)) {
      state.controlled = nearest;
    }
  }

  // The crowd settles, then lifts again for a shot on target or a big run.
  state.crowd = Math.max(0.25, state.crowd - dt * 0.02);
  if (ballSpeed(ball) > 500) state.crowd = Math.min(1, state.crowd + dt * 0.25);
}
