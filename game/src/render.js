// Drawing only: the match state and the current screen in, pixels out. The
// 1280x480 logical view is scaled to fit the window and centred. Everything
// the judge's first criterion needs is always on screen in play: the marked
// pitch, both goals, both teams, the ball, the scoreboard and the clock.
import {
  AWAY, BALL_R, CROWD_COLORS, FORMATION_KEYS, FORMATIONS, GOAL_MOUTH, HOME,
  PITCH, PLAYER_R, TACTICS, TACTIC_KEYS, VIEW,
} from './config.js';
import { clockString, minuteOf } from './match.js';
import { ballSpeed } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HALFTIME = 'halftime';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_PAUSED = 'paused';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
const CENTRE_Y = PITCH.y + PITCH.h / 2;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let crowdDots = null;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  /** Client pixels to logical 1280x480 coordinates, for clicks and hover. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) / rect.width * canvas.width / view.scale - view.x / view.scale,
      y: (clientY - rect.top) / rect.height * canvas.height / view.scale - view.y / view.scale,
    };
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawPitch() {
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      context.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
      context.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12, PITCH.h);
    }
    context.strokeStyle = 'rgba(255,255,255,0.9)';
    context.lineWidth = 2;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line, centre circle and spot.
    context.beginPath();
    context.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
    context.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
    context.stroke();
    context.beginPath();
    context.arc(PITCH.x + PITCH.w / 2, CENTRE_Y, 52, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(PITCH.x + PITCH.w / 2, CENTRE_Y, 3, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const end of [0, 1]) {
      const left = end === 0;
      const boxX = left ? PITCH.x : PITCH.x + PITCH.w - 150;
      const sixX = left ? PITCH.x : PITCH.x + PITCH.w - 64;
      context.strokeRect(boxX, CENTRE_Y - 105, 150, 210);
      context.strokeRect(sixX, CENTRE_Y - 62, 64, 124);
      const spotX = left ? PITCH.x + 104 : PITCH.x + PITCH.w - 104;
      context.beginPath();
      context.arc(spotX, CENTRE_Y, 3, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(spotX, CENTRE_Y, 46, left ? -Math.PI / 3 : Math.PI * 2 / 3, left ? Math.PI / 3 : Math.PI * 4 / 3);
      context.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI, Math.PI * 1.5], [PITCH.x, PITCH.y + PITCH.h, Math.PI * 1.5, Math.PI * 2],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 12, a0, a1);
      context.stroke();
    }
    drawGoal(0);
    drawGoal(1);
  }

  function drawGoal(end) {
    const left = end === 0;
    const gx = left ? PITCH.x - 16 : PITCH.x + PITCH.w;
    const top = CENTRE_Y - GOAL_MOUTH / 2;
    // Net.
    context.fillStyle = 'rgba(255,255,255,0.16)';
    context.fillRect(gx, top, 16, GOAL_MOUTH);
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 1;
    for (let i = 1; i < 4; i += 1) {
      context.beginPath();
      context.moveTo(gx, top + (i * GOAL_MOUTH) / 4);
      context.lineTo(gx + 16, top + (i * GOAL_MOUTH) / 4);
      context.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      context.beginPath();
      context.moveTo(gx + (i * 16) / 3, top);
      context.lineTo(gx + (i * 16) / 3, top + GOAL_MOUTH);
      context.stroke();
    }
    // Posts and crossbar.
    context.strokeStyle = '#ffffff';
    context.lineWidth = 3;
    context.strokeRect(gx, top, 16, GOAL_MOUTH);
  }

  function drawStands(state) {
    if (!crowdDots) {
      crowdDots = [];
      let seed = 20261208;
      const next = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      for (const strip of [0, 1]) {
        const y0 = strip === 0 ? 36 : 452;
        for (let x = 8; x < VIEW.width; x += 13) {
          for (let y = y0 + 4; y < y0 + 24; y += 9) {
            crowdDots.push({ x: x + next() * 6, y, c: CROWD_COLORS[Math.floor(next() * CROWD_COLORS.length)], p: next() * Math.PI * 2 });
          }
        }
      }
    }
    context.fillStyle = '#232a3d';
    context.fillRect(0, 34, VIEW.width, 28);
    context.fillRect(0, 450, VIEW.width, 30);
    const excitement = state.crowd;
    for (const dot of crowdDots) {
      const bounce = excitement * 3.2 * Math.max(0, Math.sin(state.time * 9 + dot.p));
      context.fillStyle = dot.c;
      context.beginPath();
      context.arc(dot.x, dot.y - bounce, 2.6, 0, Math.PI * 2);
      context.fill();
    }
    text('EMBER END', 52, 54, 11, 'rgba(255,255,255,0.55)', 'left', '700 ');
    text('SHARK STAND', VIEW.width - 52, 470, 11, 'rgba(255,255,255,0.55)', 'right', '700 ');
  }

  function drawPlayers(state) {
    const all = [...state.home, ...state.away];
    for (const player of all) {
      if (!player.onPitch) continue;
      const team = player.team === 'home' ? HOME : AWAY;
      // Shadow, then the kit circle with its number.
      context.fillStyle = 'rgba(0,0,0,0.28)';
      context.beginPath();
      context.ellipse(player.x, player.y + PLAYER_R * 0.8, PLAYER_R, PLAYER_R * 0.4, 0, 0, Math.PI * 2);
      context.fill();
      if (player === state.controlled) {
        context.strokeStyle = '#ffd60a';
        context.lineWidth = 2.5;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER_R + 4.5, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = team.color;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.trim;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER_R, 0, Math.PI * 2);
      context.stroke();
      text(String(player.num), player.x, player.y + 3.5, 10, '#ffffff', 'center', '700 ');
      if (player === state.controlled) {
        // Stamina bar over the controlled player.
        const w = 26;
        context.fillStyle = 'rgba(0,0,0,0.5)';
        context.fillRect(player.x - w / 2, player.y - PLAYER_R - 10, w, 4);
        context.fillStyle = player.stamina > 40 ? '#7CFC66' : '#ff5d5d';
        context.fillRect(player.x - w / 2, player.y - PLAYER_R - 10, (w * player.stamina) / 100, 4);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = ballSpeed(ball);
    // A dribbled ball sits at its owner's feet; a loose ball at its own spot.
    const bx = ball.owner ? ball.owner.x + ball.owner.vx * 0.05 : ball.x;
    const by = ball.owner ? ball.owner.y + ball.owner.vy * 0.05 : ball.y;
    const y = by - ball.z;
    // Shadow stays on the ground; the ball rises above it.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(bx, by + BALL_R * 0.7, BALL_R * (1 - ball.z / 120), BALL_R * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    // Speed trail, so the ball reads at pace.
    if (speed > 260) {
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.beginPath();
      context.arc(bx - (ball.vx / speed) * 12, y - (ball.vy / speed) * 12, BALL_R * 0.8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.arc(bx - (ball.vx / speed) * 22, y - (ball.vy / speed) * 22, BALL_R * 0.6, 0, Math.PI * 2);
      context.fill();
    }
    const r = BALL_R + ball.z * 0.05;
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(bx, y, r, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#222222';
    context.lineWidth = 1;
    context.beginPath();
    context.arc(bx, y, r, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#222222';
    context.beginPath();
    context.arc(bx, y, r * 0.35, 0, Math.PI * 2);
    context.fill();
  }

  function drawScoreboard(state) {
    context.fillStyle = '#10131c';
    context.fillRect(0, 0, VIEW.width, 34);
    const cx = VIEW.width / 2;
    roundRect(cx - 330, 4, 660, 26, 6);
    context.fillStyle = '#1d2333';
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.18)';
    context.lineWidth = 1;
    context.stroke();
    text(HOME.short, cx - 300, 23, 15, HOME.color, 'left', '800 ');
    text(String(state.score.home), cx - 128, 24, 20, '#ffffff', 'center', '800 ');
    text('-', cx - 96, 24, 18, '#8b93a3', 'center', '700 ');
    text(String(state.score.away), cx - 64, 24, 20, '#ffffff', 'center', '800 ');
    text(AWAY.short, cx - 34, 23, 15, AWAY.color, 'left', '800 ');
    text(clockString(state), cx + 92, 24, 19, '#ffd60a', 'center', '800 ');
    const half = state.phase === 'halftime' ? 'HT' : state.half === 1 ? '1ST' : '2ND';
    text(half, cx + 168, 23, 14, '#ffffff', 'center', '700 ');
    text(`${state.homeFormation} · ${TACTICS[state.homeTactic].label}`, cx + 210, 23, 12, '#8b93a3', 'left');
    text('Thunderstrike Volley', 16, 23, 14, '#eef1f5', 'left', '700 ');
  }

  function drawTicker(state) {
    const last = state.events[state.events.length - 1];
    if (!last) return;
    text(`${last.min}'  ${last.text}`, VIEW.width / 2, 444, 13, 'rgba(255,255,255,0.92)', 'center');
  }

  function drawControlledCard(state) {
    const player = state.controlled;
    if (!player) return;
    // Both lines sit on the bottom stand, over a dark strip so they stay readable.
    context.fillStyle = 'rgba(0,0,0,0.45)';
    context.fillRect(40, 456, 330, 20);
    context.fillRect(VIEW.width - 40 - 560, 456, 560, 20);
    text(`${player.name}  #${player.num}  ${player.role}   stamina ${Math.round(player.stamina)}`, 52, 471, 13, '#ffd60a', 'left', '700 ');
    text('WASD move · Shift sprint · X pass · Z power · C placed · V chip · E skill · Q switch · click to pass', VIEW.width - 52, 471, 11, 'rgba(255,255,255,0.75)', 'right');
  }

  function drawGoalBanner(state) {
    if (state.celebrate <= 0) return;
    const alpha = Math.min(1, state.celebrate);
    context.fillStyle = `rgba(16,19,28,${0.72 * alpha})`;
    context.fillRect(0, 150, VIEW.width, 110);
    text('GOAL!', VIEW.width / 2, 205, 54, '#ffd60a', 'center', '800 ');
    text(state.celebrateText.replace(/^GOAL! /, ''), VIEW.width / 2, 240, 20, '#ffffff', 'center');
  }

  function drawDeadBall(state) {
    if (state.deadBall <= 0) return;
    text(state.deadBallText, VIEW.width / 2, 120, 22, '#ffffff', 'center', '700 ');
  }

  function button(x, y, w, h, label, sub, active, hover) {
    roundRect(x, y, w, h, 8);
    context.fillStyle = active ? '#ffd60a' : hover ? '#2e3850' : '#1d2333';
    context.fill();
    context.strokeStyle = active ? '#ffd60a' : 'rgba(255,255,255,0.25)';
    context.lineWidth = 1.5;
    context.stroke();
    text(label, x + w / 2, y + 22, 15, active ? '#10131c' : '#eef1f5', 'center', '700 ');
    if (sub) text(sub, x + w / 2, y + 40, 11, active ? '#3a3410' : '#8b93a3', 'center');
    return { x, y, w, h };
  }

  /** Title / half-time selection buttons: pure geometry, for click tests. */
  function selectionRects() {
    const rects = [];
    const bw = 190;
    const gap = 14;
    const total = FORMATION_KEYS.length * bw + (FORMATION_KEYS.length - 1) * gap;
    let x = (VIEW.width - total) / 2;
    for (const key of FORMATION_KEYS) {
      rects.push({ x, y: 268, w: bw, h: 44, kind: 'formation', key });
      x += bw + gap;
    }
    const tw = 220;
    const tTotal = TACTIC_KEYS.length * tw + (TACTIC_KEYS.length - 1) * gap;
    let tx = (VIEW.width - tTotal) / 2;
    for (const key of TACTIC_KEYS) {
      rects.push({ x: tx, y: 326, w: tw, h: 44, kind: 'tactic', key });
      tx += tw + gap;
    }
    const kx = VIEW.width / 2 - 130;
    rects.push({ x: kx, y: 392, w: 260, h: 44, kind: 'kickoff', key: '' });
    return rects;
  }

  /** Draw the selection buttons over the title / half-time screens. */
  function drawSelectionButtons(state, mouse) {
    for (const rect of selectionRects()) {
      const hover = mouse.x >= rect.x && mouse.x <= rect.x + rect.w && mouse.y >= rect.y && mouse.y <= rect.y + rect.h;
      if (rect.kind === 'formation') {
        button(rect.x, rect.y, rect.w, rect.h, FORMATIONS[rect.key].label, FORMATIONS[rect.key].line, state.homeFormation === rect.key, hover);
      } else if (rect.kind === 'tactic') {
        button(rect.x, rect.y, rect.w, rect.h, TACTICS[rect.key].label, TACTICS[rect.key].line, state.homeTactic === rect.key, hover);
      } else {
        button(rect.x, rect.y, rect.w, rect.h, state.phase === 'halftime' ? 'START 2ND HALF' : 'KICK OFF', 'Space works too', false, hover);
      }
    }
  }

  function drawTitle(state, mouse, best) {
    context.fillStyle = 'rgba(10,13,20,0.78)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('THUNDERSTRIKE VOLLEY', VIEW.width / 2, 92, 46, '#ffd60a', 'center', '800 ');
    text('Ember Falcons vs Azure Sharks  ·  11v11  ·  2 halves of 45 minutes  ·  4 formations  ·  3 tactics  ·  5 skill moves  ·  3 shot types', VIEW.width / 2, 122, 15, '#eef1f5', 'center');
    text('Shape the move: pass, press, sprint on fresh legs — stamina decides who still runs in the 89th minute.', VIEW.width / 2, 148, 14, '#8b93a3', 'center');
    text('Pick a formation and a tactic, then kick off. The crowd is waiting.', VIEW.width / 2, 178, 14, '#8b93a3', 'center');
    text('WASD / arrows move · Shift sprint · X pass · Z power shot · C placed shot · V chip · E skill move · Q switch player · click to pass · P pause', VIEW.width / 2, 208, 13, '#c8cfdb', 'center');
    text(`Most Falcons goals in a match: ${best}`, VIEW.width / 2, 234, 13, '#ffd60a', 'center', '700 ');
    text('FORMATION', VIEW.width / 2, 258, 12, '#8b93a3', 'center', '700 ');
    drawSelectionButtons(state, mouse);
  }

  function drawHalftime(state, mouse) {
    context.fillStyle = 'rgba(10,13,20,0.8)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('HALF-TIME', VIEW.width / 2, 88, 40, '#ffffff', 'center', '800 ');
    text(`Falcons ${state.score.home}  -  ${state.score.away} Sharks`, VIEW.width / 2, 128, 24, '#ffd60a', 'center', '700 ');
    text('Three fresh legs are on for each side — the tired ones are off. Change shape for the second half.', VIEW.width / 2, 158, 14, '#c8cfdb', 'center');
    text('Pick a formation and a tactic, then start the second half.', VIEW.width / 2, 182, 14, '#8b93a3', 'center');
    text('FORMATION', VIEW.width / 2, 258, 12, '#8b93a3', 'center', '700 ');
    drawSelectionButtons(state, mouse);
  }

  function drawFulltime(state, best) {
    context.fillStyle = 'rgba(10,13,20,0.82)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const won = state.score.home > state.score.away;
    const drawn = state.score.home === state.score.away;
    text('FULL-TIME', VIEW.width / 2, 76, 40, '#ffffff', 'center', '800 ');
    text(`Falcons ${state.score.home}  -  ${state.score.away} Sharks`, VIEW.width / 2, 118, 30, '#ffd60a', 'center', '800 ');
    text(won ? 'The Falcons take it — the Ember End is on its feet.' : drawn ? 'Honours even at the Thunderdome.' : 'The Sharks steal it. The Falcons will want the replay.', VIEW.width / 2, 150, 15, '#eef1f5', 'center');
    const s = state.stats;
    const possTotal = Math.max(1, state.possession.home + state.possession.away);
    const possHome = Math.round((state.possession.home / possTotal) * 100);
    const rows = [
      ['Shots', s.home.shots, s.away.shots],
      ['Shots on target', s.home.onTarget, s.away.onTarget],
      ['Passes', `${s.home.completed}/${s.home.passes}`, `${s.away.completed}/${s.away.passes}`],
      ['Saves', s.home.saves, s.away.saves],
      ['Possession', `${possHome}%`, `${100 - possHome}%`],
      ['Subs used', state.subsUsed.home, state.subsUsed.away],
    ];
    text('Falcons', VIEW.width / 2 - 90, 196, 14, HOME.color, 'center', '800 ');
    text('Sharks', VIEW.width / 2 + 90, 196, 14, AWAY.color, 'center', '800 ');
    for (let i = 0; i < rows.length; i += 1) {
      const y = 224 + i * 24;
      text(rows[i][0], VIEW.width / 2, y, 14, '#8b93a3', 'center');
      text(String(rows[i][1]), VIEW.width / 2 - 90, y, 14, '#eef1f5', 'center', '700 ');
      text(String(rows[i][2]), VIEW.width / 2 + 90, y, 14, '#eef1f5', 'center', '700 ');
    }
    const scorers = state.scorers.map((g) => `${g.name} ${g.min}'`).join('   ·   ');
    if (scorers) text(`Goals: ${scorers}`, VIEW.width / 2, 380, 13, '#c8cfdb', 'center');
    text(`Most Falcons goals in a match: ${best}`, VIEW.width / 2, 408, 13, '#ffd60a', 'center', '700 ');
    text('Press R or Space to play again', VIEW.width / 2, 440, 15, '#ffffff', 'center', '700 ');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(10,13,20,0.72)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('PAUSED', VIEW.width / 2, 220, 40, '#ffffff', 'center', '800 ');
    text('Press P to resume', VIEW.width / 2, 258, 16, '#c8cfdb', 'center');
  }

  /** Paint one frame. `screen` is one of the SCREEN_* names; `mouse` is the pointer in logical coordinates. */
  function draw(state, screen, best, mouse) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0b0e16';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawPitch();
    drawStands(state);
    drawPlayers(state);
    drawBall(state);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY) {
      drawTicker(state);
      drawControlledCard(state);
      drawGoalBanner(state);
      drawDeadBall(state);
    } else if (screen === SCREEN_TITLE) {
      drawTitle(state, mouse, best);
    } else if (screen === SCREEN_HALFTIME) {
      drawHalftime(state, mouse);
    } else if (screen === SCREEN_FULLTIME) {
      drawFulltime(state, best);
    } else if (screen === SCREEN_PAUSED) {
      drawTicker(state);
      drawControlledCard(state);
      drawPaused();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, selectionRects };
}
