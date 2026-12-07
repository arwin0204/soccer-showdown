// Simple team AI: chase the ball, hold a home position, guard the goal.
// One job: decide where each non-human player runs and when it shoots,
// passes or clears. The human drives one Red Rockets outfielder; the rest
// of both teams, including both goalkeepers, are driven here.
import { BALL, PITCH, PLAYER } from './config.js';
import { attackGoalCentre, defendGoalCentre } from './teams.js';
import { kickBall } from './physics.js';

function moveToward(player, tx, ty, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) {
    player.moveX = 0;
    player.moveY = 0;
  } else {
    player.moveX = dx / len;
    player.moveY = dy / len;
  }
  player.sprint = Boolean(sprint) && player.stamina > 12;
}

function distanceToGoal(player, teamDef) {
  const goal = attackGoalCentre(teamDef);
  return Math.hypot(player.x - goal.x, player.y - goal.y);
}

/** The best pass target: a teammate further up the pitch than the passer. */
function pickPassTarget(player, squad) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of squad.players) {
    if (mate === player) continue;
    const forward = player.team === 'red' ? mate.x - player.x : player.x - mate.x;
    const dist = Math.hypot(mate.x - player.x, mate.y - player.y);
    const score = forward * 2 - dist * 0.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Drive one AI player for a tick. `controlled` is the human's player and is
 * skipped. Returns 'shoot' | 'pass' | null when the player has the ball and
 * decides to use it.
 */
export function driveAiPlayer(player, squad, foeSquad, ball, rng, controlled, carrier) {
  if (player === controlled) return null;
  const teamDef = squad.def;
  const goal = attackGoalCentre(teamDef);
  const ownGoal = defendGoalCentre(teamDef);
  const distBall = Math.hypot(player.x - ball.x, player.y - ball.y);
  const isKeeper = player.index === 0;

  if (isKeeper) {
    // The keeper shuffles along the goal line, tracking the ball, and rushes
    // out only when the ball is close and slow.
    const guardX = ownGoal.x + (teamDef.attacksRight ? 26 : -26);
    const trackY = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.42;
    if (distBall < 170 && Math.hypot(ball.vx, ball.vy) < 300) {
      moveToward(player, ball.x, ball.y, false);
    } else {
      moveToward(player, guardX, trackY, false);
    }
    return null;
  }

  // Who on this team is closest to the ball? Only the closest two chase it.
  let rank = 0;
  for (const mate of squad.players) {
    if (mate.index === 0) continue;
    if (Math.hypot(mate.x - ball.x, mate.y - ball.y) < distBall) rank += 1;
  }
  // Possession is decided by the match engine (who the ball is glued to),
  // not by ball speed: a carried ball moves at the carrier's speed.
  const teamHasBall = player === carrier;
  if (rank < 2 || teamHasBall) {
    // Chase the ball; sprint when it is far away.
    moveToward(player, ball.x, ball.y, distBall > 260);
  } else {
    // Hold shape: drift between home spot and the ball, staying goal-side.
    const anchorX = player.homeX * 0.55 + ball.x * 0.45;
    const anchorY = player.homeY * 0.6 + ball.y * 0.4;
    moveToward(player, anchorX, anchorY, false);
  }

  if (!teamHasBall) return null;
  // Has the ball: shoot when close to goal, pass when pressed, else dribble.
  const goalDist = distanceToGoal(player, teamDef);
  const nearestFoe = Math.min(
    ...foeSquad.players.map((f) => Math.hypot(f.x - player.x, f.y - player.y)),
  );
  if (goalDist < 300) {
    const aimY = goal.y + rng.range(-58, 58);
    kickBall(ball, goal.x, aimY, BALL.shootSpeed);
    player.kickCooldown = PLAYER.kickCooldown;
    return 'shoot';
  }
  if (nearestFoe < 55 && rng.next() < 0.8) {
    const target = pickPassTarget(player, squad);
    if (target) {
      kickBall(ball, target.x, target.y, BALL.passSpeed);
      player.kickCooldown = PLAYER.kickCooldown;
      return 'pass';
    }
  }
  if (goalDist < 520 && rng.next() < 0.12) {
    kickBall(ball, goal.x, goal.y + rng.range(-70, 70), BALL.shootSpeed * 0.85);
    player.kickCooldown = PLAYER.kickCooldown;
    return 'shoot';
  }
  // Dribble: nudge the ball toward the goal.
  kickBall(ball, ball.x + (goal.x - ball.x) * 0.1, ball.y, 150);
  player.kickCooldown = PLAYER.kickCooldown;
  return 'dribble';
}

/** The keeper dives for a penalty: -1 left, 0 stay, 1 right (seeded). */
export function keeperPenaltyDive(rng) {
  return rng.pick([-1, -1, 0, 1, 1]);
}

/** Where a penalty taker aims: a corner, with a small chance of missing. */
export function penaltyAim(rng, teamDef) {
  const goal = attackGoalCentre(teamDef);
  const side = rng.pick([-1, 1]);
  const miss = rng.next() < 0.12;
  return {
    x: goal.x,
    y: goal.y + side * (miss ? 110 : 62),
    miss,
  };
}
