// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, half-time and full-time.
//
// ?seed=N fixes the random draws. ?shot=kickoff|attack|goal|fulltime (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, FORMATION_KEYS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, startMatch, startSecondHalf, stepMatch } from './match.js';
import {
  ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT_CHIP, ACTION_SHOOT_PLACED,
  ACTION_SHOOT_POWER, ACTION_SKILL, ACTION_SWITCH, createInput,
} from './input.js';
import {
  SCREEN_FULLTIME, SCREEN_HALFTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** A control with nothing pressed, for the loop's later sub-steps in a frame. */
const IDLE = { dx: 0, dy: 0, sprint: false, takePass: false, takeShoot: null, takeSkill: false, takeSwitch: false, takeClick: null };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sound = createSound();
let state = createMatch(createRandom(seed));
state.sound = sound;
// A handle for playtesting and debugging (the parent run reads the match
// state through it); the game never needs it to play.
window.__thunderstrike = { get state() { return state; } };
const renderer = createRenderer(canvas);
const input = createInput(canvas, renderer.toLogical);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  try {
    const scene = stageShot(name, state);
    let painted = 0;
    function paint() {
      renderer.draw(state, scene.screen, scene.best, input.mouse());
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else window.__shotReady = true;
    }
    requestAnimationFrame(paint);
  } catch (err) {
    window.__shotError = String(err && err.message ? err.message : err);
  }
}

function runGame() {
  const inputApi = input;
  let paused = false;
  let best = readBest();
  let pendingClick = null;
  // One-shot presses (pass, shoot, skill, switch, click-to-pass) wait here
  // until a fixed step actually runs: a frame shorter than 1/60 s must never
  // swallow a press.
  const pendingShot = { takePass: false, takeShoot: null, takeSkill: false, takeSwitch: false, takeClick: null };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function screenNow() {
    if (state.phase === 'title') return SCREEN_TITLE;
    if (state.phase === 'halftime') return SCREEN_HALFTIME;
    if (state.phase === 'fulltime') return SCREEN_FULLTIME;
    return paused ? SCREEN_PAUSED : SCREEN_PLAY;
  }

  function backToTitle() {
    state = createMatch(createRandom(Math.floor(Math.random() * 4294967296)));
    state.sound = sound;
    paused = false;
    announce('Thunderstrike Volley. Pick a formation and kick off.');
  }

  /** A click on a selection button, or null when the click hit nothing. */
  function selectionHit(click) {
    for (const rect of renderer.selectionRects()) {
      if (click.x >= rect.x && click.x <= rect.x + rect.w && click.y >= rect.y && click.y <= rect.y + rect.h) return rect;
    }
    return null;
  }

  function handleClicks(clicks) {
    for (const click of clicks) {
      sound.unlock();
      if (state.phase === 'title' || state.phase === 'halftime') {
        const hit = selectionHit(click);
        if (!hit) continue;
        if (hit.kind === 'formation') state.homeFormation = hit.key;
        else if (hit.kind === 'tactic') state.homeTactic = hit.key;
        else if (state.phase === 'title') startMatch(state);
        else startSecondHalf(state);
      } else if (state.phase === 'fulltime') {
        backToTitle();
      } else if (state.phase === 'play' && !paused) {
        // A click on the pitch is a pass toward that spot; the loop picks it up.
        pendingClick = click;
      }
    }
  }

  let accumulator = 0;
  let last = performance.now();

  function handleActions() {
    const actions = inputApi.takeActions();
    const formationKey = inputApi.takeFormationKey();
    if (formationKey === -1) sound.toggleMute();
    else if (formationKey >= 1 && formationKey <= 4 && (state.phase === 'title' || state.phase === 'halftime' || state.phase === 'play')) {
      state.homeFormation = FORMATION_KEYS[formationKey - 1];
    }
    if (actions & ACTION_CONFIRM) {
      sound.unlock();
      if (state.phase === 'title') {
        startMatch(state);
        announce('Playing. Falcons versus Sharks.');
      } else if (state.phase === 'halftime') {
        startSecondHalf(state);
        announce('Second half.');
      } else if (state.phase === 'fulltime') {
        backToTitle();
      } else if (paused) {
        paused = false;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE && state.phase === 'play') {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    handleClicks(inputApi.takeClicks());
    const dir = inputApi.direction();
    pendingShot.takePass = pendingShot.takePass || Boolean(actions & ACTION_PASS);
    pendingShot.takeShoot = pendingShot.takeShoot ?? ((actions & ACTION_SHOOT_POWER) ? 'power' : (actions & ACTION_SHOOT_PLACED) ? 'placed' : (actions & ACTION_SHOOT_CHIP) ? 'chip' : null);
    pendingShot.takeSkill = pendingShot.takeSkill || Boolean(actions & ACTION_SKILL);
    pendingShot.takeSwitch = pendingShot.takeSwitch || Boolean(actions & ACTION_SWITCH);
    pendingShot.takeClick = pendingShot.takeClick ?? pendingClick;
    pendingClick = null;
    let control = {
      dx: dir.dx, dy: dir.dy, sprint: inputApi.sprint(),
      takePass: pendingShot.takePass,
      takeShoot: pendingShot.takeShoot,
      takeSkill: pendingShot.takeSkill,
      takeSwitch: pendingShot.takeSwitch,
      takeClick: pendingShot.takeClick,
    };
    if (state.phase === 'play' && !paused) {
      let consumed = false;
      while (accumulator >= STEP) {
        stepMatch(state, control, STEP);
        control = IDLE;
        consumed = true;
        accumulator -= STEP;
        if (state.phase === 'fulltime' && state.score.home > best) {
          best = state.score.home;
          saveBest(best);
        }
      }
      if (consumed) {
        pendingShot.takePass = false;
        pendingShot.takeShoot = null;
        pendingShot.takeSkill = false;
        pendingShot.takeSwitch = false;
        pendingShot.takeClick = null;
      }
    } else {
      accumulator = 0;
      pendingShot.takePass = false;
      pendingShot.takeShoot = null;
      pendingShot.takeSkill = false;
      pendingShot.takeSwitch = false;
      pendingShot.takeClick = null;
    }
    renderer.draw(state, screenNow(), best, inputApi.mouse());
  }

  // Leaving the tab pauses a running game rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.phase === 'play') {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Thunderstrike Volley. Pick a formation and a tactic, then kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
