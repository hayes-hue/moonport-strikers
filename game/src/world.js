// The match engine: two five-a-side teams, a ball, a clock and a score.
// Moonport (home, teal) is the visitor's team; Ember Bay (away, coral) is run
// by the simple football brain in decideAiPlayer. Everything moves in fixed
// steps and nothing here touches the DOM, so the screenshot scenes can run
// the same rules headlessly.
//
// Arcade rule, by design: the ball bounces off the touchlines and off the
// goal line outside the goal mouth, so the game never stops for throw-ins.
// Only the goal mouth lets it through — and that is a goal.

import { BALL, FORMATION, KICK, MATCH, PITCH, PLAYER, STAMINA } from './config.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_KICK = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_WHISTLE = 16;

const CENTRE_X = (PITCH.left + PITCH.right) / 2;
const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function formationSpot(team, slot) {
  const fx = team === 'home' ? slot.x : 1 - slot.x;
  return {
    x: PITCH.left + fx * (PITCH.right - PITCH.left),
    y: PITCH.top + slot.y * (PITCH.bottom - PITCH.top),
    role: slot.role,
  };
}

function makePlayer(team, slot, index) {
  const spot = formationSpot(team, slot);
  return {
    index,
    team,
    role: slot.role,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    faceX: team === 'home' ? 1 : -1,
    faceY: 0,
    stamina: STAMINA.max,
    kickCd: 0,
    stealCd: 0,
  };
}

export function createWorld(random) {
  const state = {
    players: [],
    ball: { x: CENTRE_X, y: CENTRE_Y, vx: 0, vy: 0, owner: -1, pickupDelay: 0 },
    score: { home: 0, away: 0 },
    elapsed: 0,
    phase: 'play', // 'play' | 'celebration' | 'fulltime'
    celebrateT: 0,
    lastScorer: null,
    controlIndex: 4,
    particles: [],
    time: 0,
  };
  for (let i = 0; i < FORMATION.length; i += 1) state.players.push(makePlayer('home', FORMATION[i], i));
  for (let i = 0; i < FORMATION.length; i += 1) state.players.push(makePlayer('away', FORMATION[i], FORMATION.length + i));

  function resetPositions(kickoffTeam) {
    for (const player of state.players) {
      const spot = formationSpot(player.team, FORMATION[player.index % FORMATION.length]);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.homeX = spot.x;
      player.homeY = spot.y;
      player.faceX = player.team === 'home' ? 1 : -1;
      player.faceY = 0;
      player.kickCd = 0;
      player.stealCd = 0;
    }
    state.ball.x = CENTRE_X;
    state.ball.y = CENTRE_Y;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = -1;
    state.ball.pickupDelay = 0;
    // The side that kicks off starts with its midfielder on the ball.
    const taker = state.players.find((p) => p.team === kickoffTeam && p.role === 'MF');
    if (taker) {
      taker.x = CENTRE_X + (kickoffTeam === 'home' ? -16 : 16);
      taker.y = CENTRE_Y;
    }
    pickControl();
  }

  function reset() {
    state.score.home = 0;
    state.score.away = 0;
    state.elapsed = 0;
    state.phase = 'play';
    state.celebrateT = 0;
    state.lastScorer = null;
    state.particles = [];
    resetPositions('home');
  }

  function pickControl() {
    // The visitor steers the home player nearest the ball (never the keeper,
    // unless he really is the closest outfield option is exhausted).
    let best = -1;
    let bestDist = Infinity;
    for (const player of state.players) {
      if (player.team !== 'home' || player.role === 'GK') continue;
      const d = distance(player.x, player.y, state.ball.x, state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player.index;
      }
    }
    state.controlIndex = best;
  }

  function kickBall(player, aimX, aimY, speed) {
    const dx = aimX - state.ball.x;
    const dy = aimY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * speed;
    state.ball.vy = (dy / len) * speed;
    state.ball.owner = -1;
    state.ball.pickupDelay = 0.32;
    player.kickCd = PLAYER.kickCooldown;
    player.faceX = dx / len;
    player.faceY = dy / len;
    return EVENT_KICK;
  }

  function bestPassTarget(player) {
    const attackX = player.team === 'home' ? PITCH.right : PITCH.left;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate.index === player.index || mate.role === 'GK') continue;
      const forward = player.team === 'home' ? mate.x - player.x : player.x - mate.x;
      let nearestFoe = Infinity;
      for (const foe of state.players) {
        if (foe.team === player.team) continue;
        nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
      }
      const score = forward * 1.4 + nearestFoe - distance(player.x, player.y, mate.x, mate.y) * 0.4 - Math.abs(mate.x - attackX) * 0.1;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function goalFor(team) {
    if (team === 'home') state.score.home += 1;
    else state.score.away += 1;
    state.lastScorer = team;
    state.phase = 'celebration';
    state.celebrateT = MATCH.celebrationSeconds;
    spawnCelebration(team);
    return team === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function spawnCelebration(team) {
    const goalX = team === 'home' ? PITCH.right : PITCH.left;
    for (let i = 0; i < 70; i += 1) {
      state.particles.push({
        x: goalX + random.range(-30, 30),
        y: random.range(PITCH.goalTop, PITCH.goalBottom),
        vx: random.range(-160, 160) + (team === 'home' ? -120 : 120),
        vy: random.range(-260, -40),
        life: random.range(0.7, 1.6),
        hue: random.int(0, 5),
      });
    }
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const stepLen = Math.min(d, speed * dt);
    player.x += (dx / d) * stepLen;
    player.y += (dy / d) * stepLen;
    player.vx = (dx / d) * speed;
    player.vy = (dy / d) * speed;
    player.faceX = dx / d;
    player.faceY = dy / d;
  }

  function nearestOfTeam(team, x, y, skipKeeper) {
    let best = null;
    let bestDist = Infinity;
    for (const player of state.players) {
      if (player.team !== team) continue;
      if (skipKeeper && player.role === 'GK') continue;
      const d = distance(player.x, player.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  // ---- the AI brain, one decision per player per step ----
  function decideAiPlayer(player, dt) {
    const ball = state.ball;
    const myGoalX = player.team === 'home' ? PITCH.left : PITCH.right;
    const foeGoalX = player.team === 'home' ? PITCH.right : PITCH.left;
    const owner = ball.owner >= 0 ? state.players[ball.owner] : null;

    if (player.role === 'GK') {
      const lineX = myGoalX + (player.team === 'home' ? 26 : -26);
      const targetY = clamp(ball.y, PITCH.goalTop - 36, PITCH.goalBottom + 36);
      if (!owner && distance(player.x, player.y, ball.x, ball.y) < 90) {
        movePlayer(player, ball.x, ball.y, PLAYER.keeperSpeed, dt);
      } else {
        movePlayer(player, lineX, targetY, PLAYER.keeperSpeed, dt);
      }
      return 0;
    }

    if (owner === player) {
      // Carrier: dribble at the other goal, veer away from the nearest foe,
      // shoot in range, pass when pressed and a lane opens.
      const foe = nearestOfTeam(player.team === 'home' ? 'away' : 'home', player.x, player.y, false);
      let aimY = CENTRE_Y + clamp((ball.y - CENTRE_Y) * 0.35, -50, 50);
      let events = 0;
      const distGoal = Math.abs(foeGoalX - player.x);
      if (foe && distance(player.x, player.y, foe.x, foe.y) < 74 && player.kickCd <= 0) {
        const mate = bestPassTarget(player);
        if (mate && random.chance(0.75)) {
          return kickBall(player, mate.x + mate.vx * 0.25, mate.y + mate.vy * 0.25, KICK.aiPassSpeed);
        }
      }
      if (distGoal < 305 && player.kickCd <= 0) {
        const spread = clamp(ball.y + random.range(-46, 46), PITCH.goalTop + 8, PITCH.goalBottom - 8);
        return kickBall(player, foeGoalX, spread, KICK.aiShootSpeed);
      }
      let tx = foeGoalX;
      let ty = aimY;
      if (foe) {
        const away = player.y - foe.y;
        ty = clamp(player.y + Math.sign(away || random.sign()) * 90, PITCH.top + 24, PITCH.bottom - 24);
        tx = player.x + (player.team === 'home' ? 220 : -220);
      }
      movePlayer(player, tx, ty, PLAYER.aiSpeed, dt);
      return events;
    }

    const iAmClosest = nearestOfTeam(player.team, ball.x, ball.y, true) === player;
    if (!owner || owner.team !== player.team) {
      // Defending or chasing a loose ball: the closest presses, the rest
      // fall back toward their formation spot, shifted toward our goal.
      if (iAmClosest) {
        const tx = owner ? owner.x : ball.x;
        const ty = owner ? owner.y : ball.y;
        movePlayer(player, tx, ty, PLAYER.aiSpeed * 1.04, dt);
      } else {
        const shift = player.team === 'home' ? -46 : 46;
        movePlayer(player, player.homeX + shift + (ball.x - CENTRE_X) * 0.12, player.homeY + (ball.y - CENTRE_Y) * 0.18, PLAYER.aiSpeed * 0.82, dt);
      }
      return 0;
    }

    // Attacking without the ball: hold a shifted formation, forwards run ahead.
    const shiftX = (ball.x - CENTRE_X) * 0.28;
    let tx = player.homeX + shiftX;
    let ty = player.homeY + (ball.y - CENTRE_Y) * 0.22;
    if (player.role === 'FW') tx += player.team === 'home' ? 60 : -60;
    movePlayer(player, tx, ty, PLAYER.aiSpeed * 0.85, dt);
    return 0;
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      ball.x = owner.x + owner.faceX * BALL.dribbleOffset;
      ball.y = owner.y + owner.faceY * BALL.dribbleOffset;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Goal or bounce, on each line.
    let events = 0;
    if (ball.y < PITCH.top + BALL.radius) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y > PITCH.bottom - BALL.radius) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy);
    }
    if (ball.x < PITCH.left + BALL.radius) {
      if (ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) return goalFor('away');
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x > PITCH.right - BALL.radius) {
      if (ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom) return goalFor('home');
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx);
    }
    return events;
  }

  function stepPossession(dt) {
    const ball = state.ball;
    if (ball.pickupDelay > 0) ball.pickupDelay -= dt;
    // Tackles: a defender standing on the carrier pokes the ball loose.
    if (ball.owner >= 0) {
      const owner = state.players[ball.owner];
      for (const foe of state.players) {
        if (foe.team === owner.team || foe.stealCd > 0) continue;
        if (distance(foe.x, foe.y, owner.x, owner.y) < PLAYER.tackleRange && random.chance(0.55)) {
          ball.owner = -1;
          ball.vx = owner.faceX * -140 + random.range(-60, 60);
          ball.vy = owner.faceY * -140 + random.range(-60, 60);
          ball.pickupDelay = 0.22;
          foe.stealCd = 0.9;
          break;
        }
      }
    }
    if (ball.owner < 0 && ball.pickupDelay <= 0 && Math.hypot(ball.vx, ball.vy) < 430) {
      let best = null;
      let bestDist = Infinity;
      for (const player of state.players) {
        if (player.kickCd > 0) continue;
        const d = distance(player.x, player.y, ball.x, ball.y);
        if (d < PLAYER.reach + BALL.radius && d < bestDist) {
          bestDist = d;
          best = player;
        }
      }
      if (best) {
        ball.owner = best.index;
        if (best.team === 'home') pickControl();
      }
    }
    // A keeper who takes the ball clears it upfield at once.
    const owner = ball.owner >= 0 ? state.players[ball.owner] : null;
    if (owner && owner.role === 'GK') {
      const targetX = owner.team === 'home' ? CENTRE_X + 190 : CENTRE_X - 190;
      return kickBall(owner, targetX, random.range(PITCH.top + 90, PITCH.bottom - 90), KICK.clearSpeed);
    }
    return 0;
  }

  /**
   * Advance one fixed step. `control` is the visitor's input for this step:
   * {dir:{x,y}, sprint, shoot, pass, click:{x,y}|null}.
   * Returns the events that happened (EVENT_* bits).
   */
  function step(dt, control) {
    state.time += dt;
    let events = 0;
    for (const player of state.players) {
      if (player.kickCd > 0) player.kickCd -= dt;
      if (player.stealCd > 0) player.stealCd -= dt;
    }
    // Celebration particles always fall, whatever the phase.
    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 620 * dt;
      particle.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);

    if (state.phase === 'celebration') {
      state.celebrateT -= dt;
      // Players drift back toward their spots while the crowd reacts.
      for (const player of state.players) movePlayer(player, player.homeX, player.homeY, 120, dt);
      if (state.celebrateT <= 0) {
        state.phase = 'play';
        resetPositions(state.lastScorer === 'home' ? 'away' : 'home');
        events |= EVENT_WHISTLE;
      }
      return events;
    }
    if (state.phase === 'fulltime') return events;

    state.elapsed += dt;
    if (state.elapsed >= MATCH.seconds) {
      state.elapsed = MATCH.seconds;
      state.phase = 'fulltime';
      state.ball.owner = -1;
      return EVENT_FULLTIME | EVENT_WHISTLE;
    }

    // The visitor's player first.
    pickControl();
    const hero = state.players[state.controlIndex];
    const speedBase = control.sprint && hero.stamina > STAMINA.tiredBelow ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    const speed = hero.stamina <= STAMINA.tiredBelow && control.sprint ? PLAYER.walkSpeed * STAMINA.tiredFactor : speedBase;
    if (control.sprint && (control.dir.x !== 0 || control.dir.y !== 0)) {
      hero.stamina = Math.max(0, hero.stamina - STAMINA.sprintDrain * dt);
    } else {
      hero.stamina = Math.min(STAMINA.max, hero.stamina + STAMINA.regen * dt);
    }
    if (control.dir.x !== 0 || control.dir.y !== 0) {
      movePlayer(hero, hero.x + control.dir.x * 100, hero.y + control.dir.y * 100, speed, dt);
    } else {
      hero.vx = 0;
      hero.vy = 0;
    }
    const ball = state.ball;
    if (ball.owner === hero.index && hero.kickCd <= 0) {
      if (control.shoot) {
        const aimY = clamp(state.mouseY ?? CENTRE_Y, PITCH.goalTop + 6, PITCH.goalBottom - 6);
        events |= kickBall(hero, PITCH.right, aimY, KICK.shootSpeed);
      } else if (control.pass) {
        const mate = bestPassTarget(hero);
        if (mate) events |= kickBall(hero, mate.x + mate.vx * 0.3, mate.y + mate.vy * 0.3, KICK.passSpeed);
      } else if (control.click) {
        const d = distance(ball.x, ball.y, control.click.x, control.click.y);
        events |= kickBall(hero, control.click.x, control.click.y, clamp(d * 2.1, 380, 1010));
      }
    }

    // Everyone else thinks for themselves (including the keeper and the
    // home players the visitor is not steering).
    for (const player of state.players) {
      if (player.index === state.controlIndex && ball.owner !== player.index) {
        // The steered player is already placed; when he has not got the ball
        // he still chases nothing on his own.
        continue;
      }
      if (player.index === state.controlIndex) continue;
      events |= decideAiPlayer(player, dt);
    }

    events |= stepPossession(dt);
    events |= stepBall(dt);

    // Keep everyone on the pitch.
    for (const player of state.players) {
      player.x = clamp(player.x, PITCH.left + PLAYER.radius, PITCH.right - PLAYER.radius);
      player.y = clamp(player.y, PITCH.top + PLAYER.radius, PITCH.bottom - PLAYER.radius);
    }
    return events;
  }

  /** Stage a just-scored goal (screenshot scenes only): the celebration the
   * real rules produce, with the ball resting in the net. */
  function stageGoal(team) {
    if (team === 'home') state.score.home += 1;
    else state.score.away += 1;
    state.lastScorer = team;
    state.phase = 'celebration';
    state.celebrateT = MATCH.celebrationSeconds;
    state.ball.x = team === 'home' ? PITCH.right - 12 : PITCH.left + 12;
    state.ball.y = (PITCH.goalTop + PITCH.goalBottom) / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.owner = -1;
    spawnCelebration(team);
  }

  reset();
  return { state, step, reset, stageGoal };
}
