// Ball physics: friction, wall bounces, goal-post bounces and goal detection.
// One job: move the ball and answer "did it cross a goal line?".
import { BALL, PITCH } from './config.js';

export function createBall(x, y) {
  return { x, y, vx: 0, vy: 0 };
}

export function resetBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Kick the ball toward (tx, ty) at the given speed. */
export function kickBall(ball, tx, ty, speed) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const capped = Math.min(speed, BALL.maxSpeed);
  ball.vx = (dx / len) * capped;
  ball.vy = (dy / len) * capped;
}

/**
 * Step the ball one tick. Returns 'red' when the Red Rockets scored,
 * 'blue' when the Blue Waves scored, or null. The goal mouth is open; the
 * rest of the goal line bounces like a wall, and the posts bounce too.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (ballSpeed(ball) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const mouthTop = PITCH.y + (PITCH.height - PITCH.goalMouth) / 2;
  const mouthBottom = mouthTop + PITCH.goalMouth;
  const r = BALL.radius;

  // Top and bottom walls always bounce.
  if (ball.y < top + r) {
    ball.y = top + r;
    ball.vy = Math.abs(ball.vy);
  } else if (ball.y > bottom - r) {
    ball.y = bottom - r;
    ball.vy = -Math.abs(ball.vy);
  }

  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  // Left goal line: inside the mouth the ball flies into the net — a goal
  // the moment its centre crosses the line. Outside the mouth the line is a
  // wall. Deep in the net the ball is caught so it cannot fly through.
  if (ball.x < left + r) {
    if (inMouth) {
      // Caught deep in the net first (the goal already counted on the
      // crossing frame); otherwise a goal the moment the centre crosses.
      if (ball.x < left - PITCH.goalDepth) {
        ball.x = left - PITCH.goalDepth;
        ball.vx = 0;
      } else if (ball.x < left) return 'blue';
    } else {
      ball.x = left + r;
      ball.vx = Math.abs(ball.vx);
    }
  } else if (ball.x > right - r) {
    if (inMouth) {
      if (ball.x > right + PITCH.goalDepth) {
        ball.x = right + PITCH.goalDepth;
        ball.vx = 0;
      } else if (ball.x > right) return 'red';
    } else {
      ball.x = right - r;
      ball.vx = -Math.abs(ball.vx);
    }
  }

  // Goal posts: small circles at the mouth corners that bounce the ball.
  for (const py of [mouthTop, mouthBottom]) {
    for (const px of [left, right]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const dist = Math.hypot(dx, dy);
      const min = r + 4;
      if (dist > 0 && dist < min) {
        const nx = dx / dist;
        const ny = dy / dist;
        ball.x = px + nx * min;
        ball.y = py + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
        }
      }
    }
  }
  return null;
}
