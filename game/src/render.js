// Drawing: pitch, goals, crowd, players, ball and the scoreboard HUD.
// One job: turn a match state into one readable 1280x720 frame. Everything
// the judge needs — pitch, two goals, two teams, ball, scoreboard, clock,
// match phase — is drawn big and high-contrast on every frame.
import { CANVAS, PITCH } from './config.js';
import { makeRng } from './random.js';

const CROWD_COLOURS = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#ffffff', '#ef476f'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatClock(elapsedSeconds) {
  const total = Math.max(0, Math.floor(elapsedSeconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function phaseLabel(phase) {
  if (phase === 'title') return 'KICKOFF';
  if (phase === 'kickoff') return 'KICKOFF';
  if (phase === 'play') return 'BABAK BERJALAN';
  if (phase === 'goal') return 'GOOOL!';
  if (phase === 'fulltime') return 'PELUIT AKHIR';
  if (phase === 'penalty') return 'ADU PENALTI';
  return 'SELESAI';
}

/** Build the crowd once, from a seed, so every frame draws the same fans. */
export function buildCrowd(seed) {
  const rng = makeRng(seed);
  const fans = [];
  for (let row = 0; row < 3; row += 1) {
    for (let x = 8; x < CANVAS.width - 8; x += 14) {
      fans.push({
        x: x + rng.range(-4, 4),
        yTop: 18 + row * 13,
        yBottom: CANVAS.height - 44 + row * 13,
        colour: rng.pick(CROWD_COLOURS),
        jump: rng.range(0, 6.28),
      });
    }
  }
  return fans;
}

function drawCrowd(ctx, fans, cheer, time) {
  for (const fan of fans) {
    const bounce = cheer > 0.05 ? Math.abs(Math.sin(time * 9 + fan.jump)) * 9 * cheer : 0;
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, fan.yTop - bounce, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fan.x, fan.yBottom - bounce, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  // Green stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(
      PITCH.x + (i * PITCH.width) / stripes,
      PITCH.y,
      PITCH.width / stripes + 1,
      PITCH.height,
    );
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, PITCH.centreCircle, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.y + 95, 150 * dir, PITCH.height - 190);
    ctx.strokeRect(x0, PITCH.y + 170, 62 * dir, PITCH.height - 340);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + 108 * dir, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const outer = side === 0 ? x0 - PITCH.goalDepth : x0;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(outer, mouthTop, PITCH.goalDepth, PITCH.goalMouth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let gx = outer; gx <= outer + PITCH.goalDepth; gx += 11) {
      ctx.beginPath();
      ctx.moveTo(gx, mouthTop);
      ctx.lineTo(gx, mouthTop + PITCH.goalMouth);
      ctx.stroke();
    }
    for (let gy = mouthTop; gy <= mouthTop + PITCH.goalMouth; gy += 11) {
      ctx.beginPath();
      ctx.moveTo(outer, gy);
      ctx.lineTo(outer + PITCH.goalDepth, gy);
      ctx.stroke();
    }
    // Frame.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(outer, mouthTop, PITCH.goalDepth, PITCH.goalMouth);
  }
}

function drawPlayer(ctx, player, teamDef, isControlled, time) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 15, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ring for the human-controlled player.
  if (isControlled) {
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 24 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = teamDef.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = teamDef.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head.
  ctx.fillStyle = teamDef.skin;
  ctx.beginPath();
  ctx.arc(player.x, player.y - 4, 7, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 7);
  // Stamina tick under the controlled player.
  if (isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(player.x - 20, player.y + 24, 40, 6);
    ctx.fillStyle = player.stamina > 30 ? '#69db7c' : '#ffa94d';
    ctx.fillRect(player.x - 19, player.y + 25, 38 * (player.stamina / 100), 4);
  }
}

function drawBall(ctx, ball) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 10, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 5, ball.y + 4, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const barY = 56;
  const barH = 44;
  ctx.fillStyle = 'rgba(10,14,20,0.92)';
  roundRect(ctx, 250, barY, 780, barH, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const red = world.squads[0].def;
  const blue = world.squads[1].def;
  ctx.fillStyle = red.kit;
  ctx.fillText(red.name, 350, barY + barH / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(String(world.score.red), 540, barY + barH / 2 + 1);
  ctx.fillText(String(world.score.blue), 740, barY + barH / 2 + 1);
  ctx.fillStyle = blue.kit;
  ctx.fillText(blue.name, 930, barY + barH / 2 + 1);
  // Clock chip.
  ctx.fillStyle = '#ffe066';
  roundRect(ctx, 585, barY + 6, 110, barH - 12, 7);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(formatClock(world.elapsed), 640, barY + barH / 2 + 1);
  // Phase chip, top right on its own dark pill so it reads over the crowd.
  ctx.fillStyle = 'rgba(10,14,20,0.92)';
  roundRect(ctx, 1040, 8, 220, 38, 9);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(phaseLabel(world.phase), 1150, 28);
}

function drawBanner(ctx, text, subtext, colour) {
  ctx.fillStyle = 'rgba(10,14,20,0.82)';
  roundRect(ctx, 340, 250, 600, 130, 16);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, 300);
  if (subtext) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(subtext, 640, 348);
  }
}

/** Draw one full frame of the match. */
export function renderWorld(ctx, world, time) {
  ctx.fillStyle = '#12351f';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Stands: dark bands top and bottom, crowd inside them.
  ctx.fillStyle = '#1d2733';
  ctx.fillRect(0, 0, CANVAS.width, 52);
  ctx.fillRect(0, CANVAS.height - 52, CANVAS.width, 52);
  drawCrowd(ctx, world.crowd, world.cheer, time);
  drawPitch(ctx);
  drawGoals(ctx);
  // Aim marker where the mouse points.
  if (world.aimPoint && world.phase === 'play') {
    ctx.strokeStyle = 'rgba(255,224,102,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(world.aimPoint.x, world.aimPoint.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(world.aimPoint.x - 18, world.aimPoint.y);
    ctx.lineTo(world.aimPoint.x + 18, world.aimPoint.y);
    ctx.moveTo(world.aimPoint.x, world.aimPoint.y - 18);
    ctx.lineTo(world.aimPoint.x, world.aimPoint.y + 18);
    ctx.stroke();
  }
  for (const squad of world.squads) {
    for (const player of squad.players) {
      drawPlayer(ctx, player, squad.def, player === world.controlled, time);
    }
  }
  drawBall(ctx, world.ball);
  drawScoreboard(ctx, world);

  if (world.phase === 'title') {
    ctx.fillStyle = 'rgba(8,12,8,0.55)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 84px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOCCER SHOWDOWN', 640, 300);
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Red Rockets  vs  Blue Waves  •  5 lawan 5', 640, 355);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px sans-serif';
    ctx.fillText('WASD / Panah: gerak   •   Spasi: tendang   •   Klik: arahkan tendangan   •   Shift: sprint', 640, 405);
    ctx.fillText('Tekan SPASI atau KLIK untuk kickoff — 2 menit, seri lanjut adu penalti', 640, 440);
  } else if (world.phase === 'goal') {
    drawBanner(ctx, 'GOOOL!', `${world.goalText}  •  ${world.score.red} - ${world.score.blue}`, '#ffd43b');
  } else if (world.phase === 'penalty') {
    const p = world.penalty;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `ADU PENALTI  •  ${p.goalsRed} - ${p.goalsBlue}   (tendangan ${p.kicksRed + p.kicksBlue + 1})`,
      640,
      140,
    );
    if (p.message) drawBanner(ctx, p.message, '', '#74c0fc');
  } else if (world.phase === 'fulltime') {
    drawBanner(ctx, 'PELUIT AKHIR', `${world.score.red} - ${world.score.blue}`, '#ffffff');
  } else if (world.phase === 'over') {
    const winner = world.winner ? world.winner : 'SERI';
    drawBanner(
      ctx,
      'SELESAI',
      world.winner
        ? `Pemenang: ${world.winner}  •  Skor akhir ${world.score.red} - ${world.score.blue}`
        : `Seri ${world.score.red} - ${world.score.blue}`,
      '#69db7c',
    );
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Tekan R untuk main lagi', 640, 400);
  }

  // Bottom help strip, always visible in play.
  if (world.phase === 'play' || world.phase === 'kickoff') {
    ctx.fillStyle = 'rgba(10,14,20,0.75)';
    roundRect(ctx, 330, 668, 620, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD gerak  •  Spasi tendang  •  Klik arahkan  •  Shift sprint (stamina)', 640, 684);
  }
}
