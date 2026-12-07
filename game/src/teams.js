// Squads into players: each player carries a home slot in its formation, a
// stamina tank, and ratings that drive pace and shooting. The home team is
// the one the player controls; the away team is driven by the AI.
import { AWAY, AWAY_BENCH, AWAY_SQUAD, FORMATIONS, HOME, HOME_BENCH, HOME_SQUAD, PITCH } from './config.js';

/** Map a formation slot (0..1 from a team's own goal) to pitch coordinates. */
export function slotToPitch(teamKey, formationKey, slot, attackDir) {
  const f = attackDir === 1 ? slot.x : 1 - slot.x;
  return {
    x: PITCH.x + f * PITCH.w,
    y: PITCH.y + slot.y * PITCH.h,
  };
}

/** Build one side's eleven from its squad and formation. */
function buildSide(team, squad, formationKey, attackDir) {
  const formation = FORMATIONS[formationKey];
  const players = squad.map((member, index) => {
    const slot = member.role === 'GK'
      ? { x: 0.03, y: 0.5 }
      : formation.slots[index - 1];
    const home = slotToPitch(team.key, formationKey, slot, attackDir);
    return {
      team: team.key, id: `${team.key}-${index}`, name: member.name, num: member.num,
      role: member.role, pace: member.pace, shoot: member.shoot, pass: member.pass,
      x: home.x, y: home.y, homeX: home.x, homeY: home.y,
      vx: 0, vy: 0, stamina: 100, sprinting: false, onPitch: true,
      skillCooldown: 0, stumble: 0,
    };
  });
  return players;
}

/** Both elevens plus both benches, fresh for a match. */
export function buildTeams(homeFormation, awayFormation, attackDir) {
  return {
    home: buildSide(HOME, HOME_SQUAD, homeFormation, attackDir),
    away: buildSide(AWAY, AWAY_SQUAD, awayFormation, -attackDir),
    homeBench: HOME_BENCH.map((m) => ({ ...m, team: 'home', stamina: 100, onPitch: false })),
    awayBench: AWAY_BENCH.map((m) => ({ ...m, team: 'away', stamina: 100, onPitch: false })),
  };
}

/**
 * Re-place every player on its formation slot (kickoff, half-time, after a
 * goal), keeping the side's attack direction and tactic push.
 */
export function placeFormation(players, teamKey, formationKey, attackDir, tacticPush) {
  const formation = FORMATIONS[formationKey];
  for (let index = 0; index < players.length; index += 1) {
    const player = players[index];
    if (!player.onPitch) continue;
    const raw = player.role === 'GK'
      ? { x: 0.03, y: 0.5 }
      : formation.slots[index - 1];
    const pushed = { x: Math.min(0.96, Math.max(0.02, raw.x + tacticPush)), y: raw.y };
    const at = slotToPitch(teamKey, formationKey, pushed, attackDir);
    player.x = at.x; player.y = at.y;
    player.homeX = at.x; player.homeY = at.y;
    player.vx = 0; player.vy = 0; player.stumble = 0;
  }
}

/** The goalkeeper of a side. */
export function goalkeeper(players) {
  return players.find((p) => p.role === 'GK');
}

/** The goal a side attacks: the x of the far goal line. */
export function attackGoalX(teamKey, attackDir) {
  const homeAttacksRight = (teamKey === 'home') === (attackDir === 1);
  return homeAttacksRight ? PITCH.x + PITCH.w : PITCH.x;
}

/** The goal a side defends: the x of its own goal line. */
export function defendGoalX(teamKey, attackDir) {
  return attackGoalX(teamKey, attackDir) === PITCH.x + PITCH.w ? PITCH.x : PITCH.x + PITCH.w;
}
