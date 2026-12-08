// The renderer: everything is drawn on one canvas in the fixed 1280x720
// logical space — striped grass, chalk markings, both goals, the players as
// kitted figures, the ball with its shadow, a broadcast scoreboard with the
// scaled match clock, and the title / pause / full-time screens.

import { FIELD, FONT, MATCH, PALETTE, PITCH, PLAYER, STAMINA, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CONFETTI = ['#f6c453', '#19c2b8', '#ef6461', '#f2f6ff', '#7bd88a', '#5aa2ff'];

export function clockText(elapsed) {
  const totalGameSeconds = (elapsed / MATCH.seconds) * MATCH.clockMinutes * 60;
  const mm = Math.floor(totalGameSeconds / 60);
  const ss = Math.floor(totalGameSeconds % 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawPitch(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mowing stripes along the pitch.
    const stripes = 14;
    const stripeW = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    const cx = (PITCH.left + PITCH.right) / 2;
    const cy = (PITCH.top + PITCH.bottom) / 2;
    ctx.beginPath();
    ctx.moveTo(cx, PITCH.top);
    ctx.lineTo(cx, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Boxes at both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(
        Math.min(gx, gx + dir * 132),
        cy - 132,
        132,
        264,
      );
      ctx.strokeRect(
        Math.min(gx, gx + dir * 52),
        cy - 66,
        52,
        132,
      );
      ctx.beginPath();
      ctx.arc(gx + dir * 88, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      // The goal itself: a white frame behind the line.
      ctx.fillStyle = '#e9eef5';
      ctx.fillRect(
        Math.min(gx, gx - dir * PITCH.goalDepth),
        PITCH.goalTop,
        PITCH.goalDepth,
        PITCH.goalBottom - PITCH.goalTop,
      );
      ctx.strokeStyle = '#c9d4e4';
      ctx.lineWidth = 1;
      for (let gy = PITCH.goalTop + 10; gy < PITCH.goalBottom; gy += 14) {
        ctx.beginPath();
        ctx.moveTo(Math.min(gx, gx - dir * PITCH.goalDepth), gy);
        ctx.lineTo(Math.max(gx, gx - dir * PITCH.goalDepth), gy);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.line;
      ctx.lineWidth = 3;
    }
    void state;
  }

  function drawBall(state) {
    const ball = state.ball;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 7, 9, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c2733';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3.4, 0, Math.PI * 2);
    ctx.arc(ball.x - 6, ball.y - 3, 2, 0, Math.PI * 2);
    ctx.arc(ball.x + 6, ball.y + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(state, player) {
    const team = TEAMS[player.team];
    // Shadow, body, trim.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (player.index === state.controlIndex && player.team === 'home') {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius + 7 + Math.sin(state.time * 6) * 1.6, 0, Math.PI * 2);
      ctx.stroke();
      // A small arrow over the steered player.
      ctx.fillStyle = PALETTE.gold;
      const ay = player.y - PLAYER.radius - 18;
      ctx.beginPath();
      ctx.moveTo(player.x - 7, ay);
      ctx.lineTo(player.x + 7, ay);
      ctx.lineTo(player.x, ay + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER.radius - 5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.fill();
    // Head.
    ctx.fillStyle = '#e8b48c';
    ctx.beginPath();
    ctx.arc(player.x, player.y - 3, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#26221f';
    ctx.beginPath();
    ctx.arc(player.x, player.y - 5.6, 6.0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Facing tick.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + player.faceX * (PLAYER.radius + 3), player.y + player.faceY * (PLAYER.radius + 3));
    ctx.stroke();
    if (player.role === 'GK') {
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(player.x - 8, player.y + 8, 16, 5);
    }
  }

  function drawScoreboard(state) {
    const w = 470;
    const x = FIELD.width / 2 - w / 2;
    const y = 14;
    ctx.fillStyle = PALETTE.board;
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 58, 10);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 25px ${FONT}`;
    ctx.fillStyle = TEAMS.home.kit;
    ctx.fillText(TEAMS.home.short, x + 62, y + 30);
    ctx.fillStyle = TEAMS.away.kit;
    ctx.fillText(TEAMS.away.short, x + w - 62, y + 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(`${state.score.home} — ${state.score.away}`, x + w / 2 - 44, y + 30);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(clockText(state.elapsed), x + w / 2 + 78, y + 30);
    // The steered player's stamina, under the board.
    const hero = state.players[state.controlIndex];
    if (hero) {
      const bw = 180;
      const bx = FIELD.width / 2 - bw / 2;
      const by = y + 66;
      ctx.fillStyle = 'rgba(10,18,34,0.72)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 12, 6);
      ctx.fill();
      ctx.fillStyle = hero.stamina > STAMINA.tiredBelow ? '#7bd88a' : '#ef6461';
      ctx.beginPath();
      ctx.roundRect(bx + 2, by + 2, (bw - 4) * (hero.stamina / STAMINA.max), 8, 4);
      ctx.fill();
    }
  }

  function drawCelebration(state) {
    for (const particle of state.particles) {
      ctx.fillStyle = CONFETTI[particle.hue % CONFETTI.length];
      ctx.fillRect(particle.x, particle.y, 6, 4);
    }
    if (state.phase !== 'celebration') return;
    const team = TEAMS[state.lastScorer];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,14,28,0.45)';
    ctx.fillRect(0, 268, FIELD.width, 128);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 76px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, 318);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    ctx.fillText(`${team.name} SCORE  ·  ${state.score.home} — ${state.score.away}`, FIELD.width / 2, 366);
  }

  function panel(width, height) {
    const x = FIELD.width / 2 - width / 2;
    const y = FIELD.height / 2 - height / 2;
    ctx.fillStyle = 'rgba(9,16,30,0.88)';
    ctx.strokeStyle = PALETTE.boardEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 16);
    ctx.fill();
    ctx.stroke();
    return { x, y, width, height };
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(6,10,22,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const box = panel(880, 400);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('MOONPORT STRIKERS', FIELD.width / 2, box.y + 84);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('Five-a-side under the harbour lights — you are MOONPORT (teal).', FIELD.width / 2, box.y + 134);
    ctx.font = `500 21px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('WASD / Arrows — move        Shift — sprint (watch stamina)', FIELD.width / 2, box.y + 190);
    ctx.fillText('Space — shoot at the mouse side of the goal', FIELD.width / 2, box.y + 224);
    ctx.fillText('X / J — pass        Mouse click — kick toward the click', FIELD.width / 2, box.y + 258);
    ctx.fillText('Two minutes on the pitch clock, scaled to ninety. Most goals wins.', FIELD.width / 2, box.y + 292);
    ctx.fillStyle = TEAMS.home.kit;
    ctx.font = `800 27px ${FONT}`;
    ctx.fillText('Click or press Enter to kick off', FIELD.width / 2, box.y + 348);
    void state;
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(6,10,22,0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const box = panel(680, 360);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, box.y + 62);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 74px ${FONT}`;
    ctx.fillText(`${TEAMS.home.short}  ${state.score.home} — ${state.score.away}  ${TEAMS.away.short}`, FIELD.width / 2, box.y + 142);
    const result = state.score.home > state.score.away
      ? 'MOONPORT WIN! The harbour sings tonight.'
      : state.score.home < state.score.away
        ? 'EMBER BAY WIN. The ferry home is a quiet one.'
        : 'A DRAW. Honours even under the lights.';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `700 27px ${FONT}`;
    ctx.fillText(result, FIELD.width / 2, box.y + 208);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 21px ${FONT}`;
    ctx.fillText('Press R or click to play a new match', FIELD.width / 2, box.y + 292);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,22,0.5)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 54px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
  }

  function draw(state, screen) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawPitch(state);
    // Players sorted so lower ones overlap upper ones naturally.
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const player of ordered) drawPlayer(state, player);
    drawBall(state);
    drawCelebration(state);
    if (screen !== SCREEN_TITLE) drawScoreboard(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw };
}
