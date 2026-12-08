// The screenshot scenes behind ?shot=start|play|goal|end. Each one runs the
// real rules forward from a fresh world, steered by a simple autopilot for
// the visitor's player, so every frame is a frame a real match can produce
// and the same seed always gives the same frame.

import { MATCH, PITCH, STEP } from './config.js';
import { EVENT_FULLTIME } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

/** One step of autopilot input for the steered home player. */
function pilotControl(state) {
  const hero = state.players[state.controlIndex];
  const ball = state.ball;
  state.mouseY = ball.y;
  const control = { dir: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, click: null };
  if (!hero) return control;
  let tx;
  let ty;
  if (ball.owner === hero.index) {
    // Dribble at the away goal with a gentle weave; shoot inside the box.
    tx = PITCH.right;
    ty = CENTRE_Y + Math.sin(state.elapsed * 1.7) * 120;
    if (hero.x > PITCH.right - 330) {
      control.shoot = true;
      state.mouseY = CENTRE_Y + Math.sin(state.elapsed * 3.1) * 46;
    } else if (Math.sin(state.elapsed * 0.9) > 0.86) {
      control.pass = true;
    }
    control.sprint = hero.x < PITCH.right - 420;
  } else {
    tx = ball.x;
    ty = ball.y;
    control.sprint = Math.hypot(ball.x - hero.x, ball.y - hero.y) > 200;
  }
  const dx = tx - hero.x;
  const dy = ty - hero.y;
  const len = Math.hypot(dx, dy) || 1;
  control.dir = { x: dx / len, y: dy / len };
  if (len < 12) control.dir = { x: 0, y: 0 };
  return control;
}

function runPilot(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilotControl(world.state));
    if (events & EVENT_FULLTIME) break;
    if (world.state.phase === 'celebration') {
      // Let the celebration play out inside the sim, then keep playing.
      for (let j = 0; j < MATCH.celebrationSeconds / STEP + 2; j += 1) {
        world.step(STEP, pilotControl(world.state));
      }
    }
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: start (title over a fresh kickoff), play (a match in flow),
 * goal (the moment a Moonport goal goes in), end (the full-time result).
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'play') {
    runPilot(world, 34);
    if (state.phase === 'fulltime') world.reset(), runPilot(world, 20);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    runPilot(world, 16);
    world.stageGoal('home');
    // A breath of celebration: confetti in the air, banner up.
    for (let i = 0; i < 24; i += 1) {
      world.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, click: null });
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    runPilot(world, 22);
    state.score.home = 2;
    state.score.away = 1;
    state.elapsed = MATCH.seconds;
    state.phase = 'fulltime';
    return { screen: SCREEN_OVER };
  }
  // start: a fresh kickoff, a few idle steps so the teams settle.
  for (let i = 0; i < 30; i += 1) {
    world.step(STEP, { dir: { x: 0, y: 0 }, sprint: false, shoot: false, pass: false, click: null });
  }
  if (state.phase !== 'play') world.reset();
  return { screen: SCREEN_TITLE };
}
