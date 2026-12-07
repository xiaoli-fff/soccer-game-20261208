// The other twenty-one players: teammates hold their shape and make runs,
// opponents press the carrier and cover, goalkeepers track the ball and dive,
// and a carrier with the ball picks a dribble, a pass or a shot by the same
// rules the human's team-mates use when they win it.
import { GOAL_MOUTH, PITCH, TACTICS } from './config.js';
import { attackGoalX, defendGoalX, goalkeeper } from './teams.js';
import { clamp, dist, movePlayer, passTo, shootAtGoal } from './physics.js';

/** Where a player stands when play is settled: its home slot, shifted by the ball. */
export function shapeTarget(player, state, attackDir) {
  const team = player.team === 'home' ? state.home : state.away;
  const tactic = TACTICS[player.team === 'home' ? state.homeTactic : state.awayTactic];
  const ball = state.ball;
  const shift = (ball.x - (PITCH.x + PITCH.w / 2)) / PITCH.w;
  const push = tactic.push * PITCH.w * (player.team === 'home' ? attackDir : -attackDir);
  const x = clamp(player.homeX + shift * 130 + push, PITCH.x + 12, PITCH.x + PITCH.w - 12);
  const y = clamp(player.homeY + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.28, PITCH.y + 12, PITCH.y + PITCH.h - 12);
  return { x, y };
}

/** Pick a pass: the most open team-mate roughly in the wanted direction. */
export function choosePassTarget(state, carrier, wantX, wantY) {
  const mates = (carrier.team === 'home' ? state.home : state.away)
    .filter((p) => p !== carrier && p.onPitch && p.role !== 'GK');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const d = Math.hypot(dx, dy);
    if (d < 30 || d > 560) continue;
    const align = (dx * wantX + dy * wantY) / (d * Math.max(1, Math.hypot(wantX, wantY)));
    const forward = (dx * (carrier.team === 'home' ? state.attackDir : -state.attackDir)) / d;
    let openness = 0;
    const foes = carrier.team === 'home' ? state.away : state.home;
    for (const foe of foes) {
      if (dist(foe.x, foe.y, mate.x, mate.y) < 46) openness -= 1;
    }
    const score = align * 1.6 + forward * 0.9 + openness * 0.5 - d / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * What an AI carrier does with the ball: shoot when close and the angle is
 * there, pass when pressed, otherwise dribble at the goal with a sidestep
 * away from the nearest defender.
 */
export function carrierDecision(state, carrier, random) {
  const goalX = attackGoalX(carrier.team, state.attackDir);
  const goalY = PITCH.y + PITCH.h / 2;
  const dGoal = dist(carrier.x, carrier.y, goalX, goalY);
  const foes = carrier.team === 'home' ? state.away : state.home;
  let nearestFoe = null;
  let nearestD = Infinity;
  for (const foe of foes) {
    const d = dist(foe.x, foe.y, carrier.x, carrier.y);
    if (d < nearestD) {
      nearestD = d;
      nearestFoe = foe;
    }
  }
  const dirToGoal = carrier.team === 'home' ? state.attackDir : -state.attackDir;
  const angle = Math.abs(carrier.y - goalY) / Math.max(1, dGoal);
  if (dGoal < 230 && angle < 0.55 && random() < 0.3) {
    const type = random() < 0.55 ? 'power' : (random() < 0.5 ? 'placed' : 'chip');
    const targetY = goalY + (random() - 0.5) * (GOAL_MOUTH - 30);
    return { kind: 'shoot', type, targetY };
  }
  if (nearestD < 34 && random() < 0.25) {
    const target = choosePassTarget(state, carrier, dirToGoal, (goalY - carrier.y) * 0.4);
    if (target) return { kind: 'pass', target };
  }
  const evade = nearestFoe && nearestD < 60
    ? clamp((carrier.y - nearestFoe.y) / 60, -1, 1) * 60
    : 0;
  return {
    kind: 'dribble',
    x: clamp(carrier.x + dirToGoal * 120, PITCH.x, PITCH.x + PITCH.w),
    y: clamp(carrier.y + evade + (goalY - carrier.y) * 0.15, PITCH.y + 10, PITCH.y + PITCH.h - 10),
  };
}

/** The goalkeeper's target: on the line, shading toward the ball, diving at shots. */
export function keeperTarget(state, keeper) {
  const ball = state.ball;
  const goalX = defendGoalX(keeper.team, state.attackDir);
  const inwards = keeper.team === 'home' ? state.attackDir : -state.attackDir;
  const centreY = PITCH.y + PITCH.h / 2;
  // The ball is coming at this goal when it travels toward the goal line:
  // opposite to the direction that points into the pitch from the line.
  const ballComing = (ball.vx * -inwards > 260) && Math.abs(ball.x - goalX) < 420;
  const lineX = goalX + inwards * 16;
  if (ballComing) {
    // Dive at where the ball is going, with the error the shot gave him:
    // a well-placed corner beats a keeper who guessed wrong.
    const diveY = clamp(ball.y + (ball.keeperErr ?? 0), centreY - GOAL_MOUTH / 2 - 6, centreY + GOAL_MOUTH / 2 + 6);
    return { x: lineX + (ball.x - goalX) * 0.1, y: diveY, dive: true };
  }
  // Otherwise hold near the middle of the goal, shading only a third of the
  // way toward the ball: a keeper who tracks it perfectly saves everything.
  const trackY = centreY + (ball.y - centreY) * 0.35;
  return { x: lineX, y: clamp(trackY, centreY - 30, centreY + 30), dive: false };
}

/**
 * Move every player the human does not control: pressers chase the carrier,
 * the rest hold shape, carriers decide, keepers track the ball. The human's
 * controlled player is moved by the input in match.js, never here.
 */
export function updateAi(state, dt, random) {
  const ball = state.ball;
  const carrier = ball.owner;
  const carrierTeam = carrier ? carrier.team : null;
  for (const side of ['home', 'away']) {
    const players = state[side];
    const foes = side === 'home' ? state.away : state.home;
    const tactic = TACTICS[side === 'home' ? state.homeTactic : state.awayTactic];
    const pressers = [];
    if (carrier && carrierTeam !== side) {
      const sorted = [...players].filter((p) => p.onPitch && p.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
      for (let i = 0; i < tactic.pressers && i < sorted.length; i += 1) pressers.push(sorted[i]);
    }
    for (const player of players) {
      if (!player.onPitch) continue;
      if (player.stumble > 0) {
        player.stumble -= dt;
        continue;
      }
      if (side === 'home' && player === state.controlled) continue;
      if (player === carrier) {
        // A carrier decides only twice a second: dribble between decisions,
        // so a shot or a pass is a choice, not a coin flip every frame.
        if ((player.nextDecision ?? 0) > state.time) {
          const dirToGoal = player.team === 'home' ? state.attackDir : -state.attackDir;
          movePlayer(player, clamp(player.x + dirToGoal * 120, PITCH.x, PITCH.x + PITCH.w), clamp(player.y + (PITCH.y + PITCH.h / 2 - player.y) * 0.15, PITCH.y + 10, PITCH.y + PITCH.h - 10), dt, false);
          continue;
        }
        player.nextDecision = state.time + 0.4 + random() * 0.4;
        const decision = carrierDecision(state, player, random);
        if (decision.kind === 'shoot') {
          const name = shootAtGoal(ball, player, attackGoalX(side, state.attackDir), decision.targetY, decision.type, random);
          state.noteShot(player, decision.type, name);
        } else if (decision.kind === 'pass') {
          passTo(ball, player, decision.target);
          state.notePass(player, decision.target, true);
        } else {
          movePlayer(player, decision.x, decision.y, dt, false);
        }
        continue;
      }
      if (player.role === 'GK') {
        const keeper = goalkeeper(players);
        if (player === keeper) {
          const target = keeperTarget(state, player);
          movePlayer(player, target.x, target.y, dt, target.dive);
        }
        continue;
      }
      if (pressers.includes(player) && carrier) {
        movePlayer(player, carrier.x + carrier.vx * 0.15, carrier.y + carrier.vy * 0.15, dt, true);
        continue;
      }
      // A team-mate of the carrier pushes forward to offer a run.
      if (carrierTeam === side && carrier) {
        const target = shapeTarget(player, state, state.attackDir);
        const forward = player.team === 'home' ? state.attackDir : -state.attackDir;
        const run = player.role === 'ST' || player.role === 'RW' || player.role === 'LW';
        movePlayer(player, target.x + (run ? forward * 70 : 0), target.y, dt, false);
        continue;
      }
      const target = shapeTarget(player, state, state.attackDir);
      movePlayer(player, target.x, target.y, dt, false);
    }
  }
}
