// Movement and ball physics: players accelerate toward a target and are
// capped by pace and stamina; the ball rolls with friction, rises on a shot
// or chip under gravity, and is caught by the nearest player who can reach it.
import { BALL_R, CROSSBAR_Z, PASS_SPEED, PITCH, PLAYER_R, SHOT_TYPES } from './config.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** A player's top speed in px/s: pace rating, stamina, and sprint. */
export function topSpeed(player, sprinting) {
  const base = 118 + player.pace * 0.55;
  const tired = 0.72 + 0.28 * (player.stamina / 100);
  return base * tired * (sprinting ? 1.32 : 1);
}

/** Steer a player toward (tx, ty) for one step, with acceleration. */
export function movePlayer(player, tx, ty, dt, sprinting) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx *= 0.8; player.vy *= 0.8;
    return;
  }
  const max = topSpeed(player, sprinting);
  const wantX = (dx / d) * max;
  const wantY = (dy / d) * max;
  const accel = 900 * dt;
  player.vx += clamp(wantX - player.vx, -accel, accel);
  player.vy += clamp(wantY - player.vy, -accel, accel);
  player.x = clamp(player.x + player.vx * dt, PITCH.x - 26, PITCH.x + PITCH.w + 26);
  player.y = clamp(player.y + player.vy * dt, PITCH.y - 20, PITCH.y + PITCH.h + 20);
  player.sprinting = sprinting;
}

/** Keep a player inside the pitch plus a small margin. */
export function keepOnPitch(player) {
  player.x = clamp(player.x, PITCH.x - 24, PITCH.x + PITCH.w + 24);
  player.y = clamp(player.y, PITCH.y - 18, PITCH.y + PITCH.h + 18);
}

/** Kick the ball from the kicker's feet toward (tx, ty) at a speed, with a loft. */
export function kickBall(ball, kicker, tx, ty, speed, loft) {
  const x = kicker.x;
  const y = kicker.y;
  const d = Math.max(1, dist(x, y, tx, ty));
  ball.x = x;
  ball.y = y;
  ball.vx = ((tx - x) / d) * speed;
  ball.vy = ((ty - y) / d) * speed;
  ball.vz = loft;
  ball.owner = null;
  // The kicker cannot collect his own kick until it has travelled clear of
  // him: without this the shooter re-collects his own shot on the first step.
  ball.lastKicker = kicker;
  ball.kickX = x;
  ball.kickY = y;
}

/** One step of the ball: friction on the ground, gravity in the air. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 620 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = ball.z > 0 ? 0.12 : 0.55;
  const slow = Math.max(0, 1 - drag * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0; ball.vy = 0;
  }
}

/** Ball speed across the ground, for the trail and the crowd. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/**
 * Shoot from a player at the goal they attack: `type` is one of the three
 * shot types, `targetY` the spot on the goal line aimed at. Returns the
 * shot's name for the event feed.
 */
export function shootAtGoal(ball, shooter, goalX, targetY, type, random) {
  const shot = SHOT_TYPES[type];
  const spread = (random() - 0.5) * 2 * shot.spread * (1 - shooter.shoot / 140);
  kickBall(ball, shooter, goalX, targetY + spread, shot.speed, shot.loft);
  ball.lastShooter = shooter;
  ball.shotTeam = shooter.team;
  // The keeper reads the shot a little wrong: the error decides whether a
  // well-placed corner beats him.
  ball.keeperErr = (random() - 0.5) * 28;
  return shot.name;
}

/** Pass to a teammate, leading them by their velocity. */
export function passTo(ball, passer, target) {
  const lead = 0.28;
  kickBall(ball, passer, target.x + target.vx * lead, target.y + target.vy * lead, PASS_SPEED, 0);
  ball.passTeam = passer.team;
}

/**
 * Who, if anyone, collects a loose ball: the nearest player within reach
 * whose feet are under it (a ball above the crossbar cannot be caught).
 * The player who just kicked it is left out until the ball has travelled
 * 40 px from the kick, so a shot or a pass is never re-collected at once.
 */
export function collectorFor(ball, players) {
  if (ball.z > CROSSBAR_Z) return null;
  let best = null;
  let bestD = PLAYER_R + BALL_R + 4;
  for (const player of players) {
    if (!player.onPitch || player.stumble > 0) continue;
    if (player === ball.lastKicker && dist(ball.x, ball.y, ball.kickX ?? ball.x, ball.kickY ?? ball.y) < 40) continue;
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}
