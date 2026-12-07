// Deterministic screenshot scenes (?shot=start|play|end&seed=1). Each scene
// plays the real match forward from a fresh seeded world for a fixed number
// of steps, so the frame is what a short game really looks like and the same
// seed always gives the same frame. No scene is staged by hand.
import { MATCH, STEP } from './config.js';
import { createMatch, startMatch, stepMatch } from './match.js';

function snapshot(world) {
  return JSON.parse(
    JSON.stringify({
      squads: world.squads,
      ball: world.ball,
      score: world.score,
      elapsed: world.elapsed,
      phase: world.phase,
      phaseTimer: world.phaseTimer,
      goalText: world.goalText,
      lastScorer: world.lastScorer,
      winner: world.winner,
      cheer: world.cheer,
      aimPoint: world.aimPoint,
      penalty: world.penalty,
    }),
  );
}

function restore(world, snap) {
  world.squads = snap.squads;
  world.ball = snap.ball;
  world.score = snap.score;
  world.elapsed = snap.elapsed;
  world.phase = snap.phase;
  world.phaseTimer = snap.phaseTimer;
  world.goalText = snap.goalText;
  world.lastScorer = snap.lastScorer;
  world.winner = snap.winner;
  world.cheer = snap.cheer;
  world.aimPoint = snap.aimPoint;
  world.penalty = snap.penalty;
  // The controlled player is the Red Rockets outfielder nearest the ball.
  let best = world.squads[0].players[1];
  let bestDist = Infinity;
  for (let i = 1; i < world.squads[0].players.length; i += 1) {
    const p = world.squads[0].players[i];
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  world.controlled = best;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen phase to draw.
 */
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') {
    // Kickoff: title screen, 0-0, clock 00:00, both teams in formation.
    return;
  }
  startMatch(world);
  if (name === 'play') {
    // Play until the first goal lands (ball in the net, GOOOL! banner, score
    // on the board), or keep the frame where the ball came closest to a goal.
    let bestSnap = null;
    let bestDist = Infinity;
    const maxSteps = Math.floor(100 / STEP);
    for (let i = 0; i < maxSteps; i += 1) {
      stepMatch(world, STEP, null, true);
      if (world.phase === 'goal') return;
      const goalX = world.ball.x < 640 ? 70 : 1210;
      const d = Math.hypot(world.ball.x - goalX, world.ball.y - 360);
      if (world.elapsed > 15 && d < bestDist) {
        bestDist = d;
        bestSnap = snapshot(world);
      }
      if (world.phase === 'over') break;
    }
    if (bestSnap) restore(world, bestSnap);
    return;
  }
  // End: play the whole match, penalties included, to the final whistle.
  const maxSteps = Math.floor(600 / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    stepMatch(world, STEP, null, true);
    if (world.phase === 'over') return;
  }
}

export function createShotWorld(seed) {
  const world = createMatch(seed);
  return world;
}

export { MATCH };
