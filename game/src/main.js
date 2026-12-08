// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match's random source. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { FIELD, LAST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK } from './world.js';
import { ACTION_PAUSE, ACTION_RESTART, ACTION_START, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
window.__world = world;
const renderer = createRenderer(canvas);
const sound = createSound();

/** Map a client (mouse) point into the logical 1280x720 space the canvas draws. */
function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const drawnW = FIELD.width * scale;
  const drawnH = FIELD.height * scale;
  const offsetX = rect.left + (rect.width - drawnW) / 2;
  const offsetY = rect.top + (rect.height - drawnH) / 2;
  return {
    x: (clientX - offsetX) / scale,
    y: (clientY - offsetY) / scale,
  };
}

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function readLast() {
  try {
    return window.localStorage.getItem(LAST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveLast(text) {
  try {
    window.localStorage.setItem(LAST_KEY, text);
  } catch {
    // Storage can be off (private windows): the last result then is not kept.
  }
}

function runGame() {
  const input = createInput(canvas, toLogical);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    sound.whistle(1);
    announce('Kick off. Moonport against Ember Bay.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const { home, away } = world.state.score;
    saveLast(`Moonport ${home} — ${away} Ember Bay`);
    sound.whistle(3);
    announce(`Full time. Moonport ${home}, Ember Bay ${away}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_START && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) startMatch();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_START) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function stepOnce() {
    const mouse = input.mouse();
    world.state.mouseY = mouse.y;
    const control = {
      dir: input.direction(),
      sprint: input.sprint(),
      shoot: input.shoot(),
      pass: input.pass(),
      click: screen === SCREEN_PLAY ? input.takeClick() : null,
    };
    if (screen !== SCREEN_PLAY) control.click = null;
    const events = world.step(STEP, control);
    if (events & EVENT_KICK) sound.kick();
    if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
      sound.goal();
      const scorer = events & EVENT_GOAL_HOME ? 'Moonport' : 'Ember Bay';
      announce(`Goal for ${scorer}. ${world.state.score.home} — ${world.state.score.away}.`);
    }
    if (events & EVENT_FULLTIME && screen === SCREEN_PLAY) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        stepOnce();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // The title and full-time screens still show a living pitch behind
      // their panels: idle steps keep the teams in place without a clock.
      if (screen === SCREEN_TITLE) world.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, click: null });
    }
    renderer.draw(world.state, screen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  const lastResult = readLast();
  announce(lastResult ? `Moonport Strikers. Last match: ${lastResult}. Click or press Enter to play.` : 'Moonport Strikers. Click or press Enter to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
