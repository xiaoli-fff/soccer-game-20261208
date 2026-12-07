[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600/)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/xiaoli-fff/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600/)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/xiaoli-fff/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600/)

# Thunderstrike Volley — Falcons vs Sharks at the Thunderdome

**Thunderstrike Volley — 11v11, 90-minute full match, 4 formations, 3 tactics, 5 skill moves, 3 shot types, stamina + a roaring crowd.**

A complete 2D top-down soccer game in plain static files. The Ember Falcons
host the Azure Sharks at the Thunderdome for a full 90-minute match: two
halves of 45 minutes, half-time substitutions, a final whistle, a result
screen with match stats, and a restart. You control the Falcon nearest the
ball — the ring marks him — and the game switches control to whoever wins it.

## How it plays

- **Move:** WASD / arrow keys. **Sprint:** Shift (drains stamina; tired legs
  run slower, so sprinting everywhere loses you the 89th minute).
- **Pass:** X, or click anywhere on the pitch — the ball travels to the
  team-mate nearest your click. Passes are led, so a runner collects them in
  stride; a defender tight on the lane can nick one away.
- **Shoot:** Z power shot, C placed shot, V chip shot. A power shot at full
  sprint becomes a knuckleball that wobbles in the air. Aim with up/down as
  you shoot: the ball rises on a chip and on a power shot, and the keeper
  dives at shots on target.
- **Skill moves:** E, and the move fits the moment — step-over at a sprint
  (the defender stumbles), nutmeg when one is tight on you, rainbow flick
  when one closes from the front, Cruyff turn when you have room.
- **Switch player:** Q jumps control to the Falcon nearest the ball.
- **Shape the match:** pick 1 of 4 formations (4-4-2, 4-3-3, 3-5-2, 5-3-2)
  and 1 of 3 tactics (Attacking, Balanced, Defensive) on the title screen,
  change them at half-time, or press 1–4 mid-match. At half-time three fresh
  legs come on for each side, lowest stamina off.
- **The match:** the clock runs 90 minutes, the scoreboard always shows the
  score, the minute and the half, the crowd bounces in the stands and erupts
  on a goal, and the event ticker calls the goals, the saves and the subs.
  Throw-ins, corners and goal kicks all restart play; the team that concedes
  kicks off again.
- **Pause:** P. **Mute:** M. Your best — most Falcons goals in a match — is
  kept between visits.

## Files

- `game/index.html` — the page; `game/src/` holds one module per job:
  `config.js` (constants, teams, formations, tactics, skill moves, shots),
  `random.js` (seeded RNG), `teams.js` (squads into players, formation
  slots), `physics.js` (movement, ball, passes, shots), `ai.js` (team shape,
  pressing, goalkeepers, carrier decisions), `match.js` (clock, halves,
  goals, restarts, subs, stamina, skill moves, events), `sound.js`
  (WebAudio whistle, kicks and crowd — no audio files), `render.js`
  (pitch, stands, players, ball, scoreboard, screens), `input.js`
  (keyboard and mouse), `shots.js` (the four screenshot scenes), `main.js`
  (boot and loop).
- `screenshots/` — four real renders of the game: kickoff, a shot rising at
  the goal, a goal celebration, and the full-time result.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — local static server for playtesting (`node serve.ts`, then
  http://localhost:8080).

## Play it

```sh
node serve.ts
# open http://localhost:8080 — desktop Chrome, no network needed
```

Screenshots are staged with `?shot=kickoff|attack|goal|fulltime&seed=20261208`
(see `shots.json`); every scene is a real match state built by the game's
own rules.

## License

MIT — see `LICENSE`.
