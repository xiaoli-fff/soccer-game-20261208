// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (pass, the three shots, skill move, switch, pause, confirm) are
// queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Clicks come back in the
// game's logical 1280x480 coordinates, for buttons and click-to-pass.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT_POWER = 8;
export const ACTION_SHOOT_PLACED = 16;
export const ACTION_SHOOT_CHIP = 32;
export const ACTION_SKILL = 64;
export const ACTION_SWITCH = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter', 'KeyR']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX']);
const SHOOT_POWER = new Set(['KeyZ']);
const SHOOT_PLACED = new Set(['KeyC']);
const SHOOT_CHIP = new Set(['KeyV']);
const SKILL = new Set(['KeyE']);
const SWITCH = new Set(['Tab', 'KeyQ']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);
const FORMATION = new Set(['Digit1', 'Digit2', 'Digit3', 'Digit4']);
const MUTE = new Set(['KeyM']);

export function createInput(target, toLogical) {
  const held = new Set();
  let actions = 0;
  let clicks = [];
  let mouse = { x: 640, y: 240 };
  let formationKey = 0;

  function press(event) {
    if (event.repeat) return;
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (PASS.has(event.code)) actions |= ACTION_PASS;
    else if (SHOOT_POWER.has(event.code)) actions |= ACTION_SHOOT_POWER;
    else if (SHOOT_PLACED.has(event.code)) actions |= ACTION_SHOOT_PLACED;
    else if (SHOOT_CHIP.has(event.code)) actions |= ACTION_SHOOT_CHIP;
    else if (SKILL.has(event.code)) actions |= ACTION_SKILL;
    else if (SWITCH.has(event.code)) actions |= ACTION_SWITCH;
    else if (FORMATION.has(event.code)) formationKey = Number(event.code.slice(-1));
    else if (MUTE.has(event.code)) formationKey = -1;
    else return;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    held.add(event.code);
    press(event);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => held.clear());
  target.addEventListener('pointerdown', (event) => {
    const at = toLogical(event.clientX, event.clientY);
    clicks.push(at);
    mouse = at;
  });
  target.addEventListener('pointermove', (event) => {
    mouse = toLogical(event.clientX, event.clientY);
  });

  function axis(neg, pos) {
    const hasNeg = [...neg].some((code) => held.has(code));
    const hasPos = [...pos].some((code) => held.has(code));
    return (hasPos ? 1 : 0) - (hasNeg ? 1 : 0);
  }

  return {
    /** Steering: dx -1..1 (left/right), dy -1..1 (up/down). */
    direction() {
      return { dx: axis(LEFT, RIGHT), dy: axis(UP, DOWN) };
    },
    sprint() {
      return [...SPRINT].some((code) => held.has(code));
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in logical coordinates. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** The latest pointer position, in logical coordinates (for hover). */
    mouse() {
      return mouse;
    },
    /** A formation key (1-4) pressed since the last call, or -1 for mute, else 0. */
    takeFormationKey() {
      const taken = formationKey;
      formationKey = 0;
      return taken;
    },
  };
}
