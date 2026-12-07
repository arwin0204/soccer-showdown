// Match engine: the state machine (title → kickoff → play → goal → full
// time → penalties → over), player movement, ball carrying, human kicks,
// stamina and the penalty shootout. One job: advance the match one tick.
import { BALL, MATCH, PITCH, PLAYER, STEP } from './config.js';
import { makeRng } from './random.js';
import { kickBall, resetBall, stepBall } from './physics.js';
import {
  attackGoalCentre,
  createSquads,
  nearestOutfieldPlayer,
  resetSquadsForKickoff,
} from './teams.js';
import { driveAiPlayer, keeperPenaltyDive, penaltyAim } from './ai.js';
import { buildCrowd } from './render.js';

function centreSpot() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function createMatch(seed) {
  const rng = makeRng(seed);
  const squads = createSquads();
  const spot = centreSpot();
  const world = {
    seed,
    rng,
    squads,
    ball: { x: spot.x, y: spot.y, vx: 0, vy: 0 },
    score: { red: 0, blue: 0 },
    elapsed: 0,
    phase: 'title',
    phaseTimer: 0,
    goalText: '',
    lastScorer: null,
    winner: null,
    cheer: 0,
    controlled: squads[0].players[4],
    crowd: buildCrowd(seed),
    aimPoint: null,
    penalty: null,
    time: 0,
  };
  return world;
}

/** Start a fresh match from the title screen. */
export function startMatch(world) {
  world.score = { red: 0, blue: 0 };
  world.elapsed = 0;
  world.winner = null;
  world.cheer = 0;
  world.penalty = null;
  resetSquadsForKickoff(world.squads, 'red');
  const spot = centreSpot();
  resetBall(world.ball, spot.x, spot.y);
  world.phase = 'kickoff';
  world.phaseTimer = MATCH.kickoffPauseSeconds;
  world.controlled = nearestOutfieldPlayer(world.squads[0], world.ball);
}

function beginKickoff(world, kickingTeamId) {
  resetSquadsForKickoff(world.squads, kickingTeamId);
  const spot = centreSpot();
  resetBall(world.ball, spot.x, spot.y);
  world.phase = 'kickoff';
  world.phaseTimer = MATCH.kickoffPauseSeconds;
  world.controlled = nearestOutfieldPlayer(world.squads[0], world.ball);
}

function beginPenalties(world) {
  world.penalty = {
    kicksRed: 0,
    kicksBlue: 0,
    goalsRed: 0,
    goalsBlue: 0,
    turn: 'red',
    stage: 'setup',
    timer: 0.6,
    message: '',
    aim: null,
    dive: 0,
    scored: false,
  };
  world.phase = 'penalty';
  world.phaseTimer = 0;
  setupPenaltyKick(world);
}

function setupPenaltyKick(world) {
  const p = world.penalty;
  const shootingRed = p.turn === 'red';
  const squad = world.squads[shootingRed ? 0 : 1];
  const keeperSquad = world.squads[shootingRed ? 1 : 0];
  const goal = attackGoalCentre(squad.def);
  const spotX = goal.x + (shootingRed ? -190 : 190);
  const spotY = PITCH.y + PITCH.height / 2;
  // Shooter on the spot, keeper on the line, everyone else watches.
  for (const s of world.squads) {
    for (const player of s.players) {
      player.moveX = 0;
      player.moveY = 0;
      player.vx = 0;
      player.vy = 0;
    }
  }
  const shooter = squad.players[4];
  shooter.x = spotX;
  shooter.y = spotY;
  const keeper = keeperSquad.players[0];
  keeper.x = goal.x + (shootingRed ? -24 : 24);
  keeper.y = spotY;
  resetBall(world.ball, spotX + (shootingRed ? 26 : -26), spotY);
  p.stage = 'setup';
  p.timer = 0.6;
  p.message = shootingRed ? 'Penalti MERAH — Spasi / klik untuk menendang' : 'Penalti BIRU';
  p.aim = null;
}

function takePenaltyKick(world, aimPoint) {
  const p = world.penalty;
  const shootingRed = p.turn === 'red';
  const squad = world.squads[shootingRed ? 0 : 1];
  const goal = attackGoalCentre(squad.def);
  const aim = aimPoint ?? penaltyAim(world.rng, squad.def);
  const dive = keeperPenaltyDive(world.rng);
  const side = aim.y > goal.y ? 1 : -1;
  p.scored = !aim.miss && !(dive === side && world.rng.next() < 0.7);
  p.aim = aim;
  p.dive = dive;
  // The keeper dives the way the seed chose.
  const keeper = world.squads[shootingRed ? 1 : 0].players[0];
  keeper.moveX = 0;
  keeper.moveY = dive;
  kickBall(world.ball, aim.x, aim.y, BALL.shootSpeed);
  p.stage = 'flight';
  p.timer = 0.9;
  p.message = '';
}

function finishPenaltyKick(world) {
  const p = world.penalty;
  if (p.scored) {
    if (p.turn === 'red') p.goalsRed += 1;
    else p.goalsBlue += 1;
    world.cheer = 1;
    p.message = 'GOL PENALTI!';
  } else {
    p.message = 'GAGAL!';
  }
  if (p.turn === 'red') p.kicksRed += 1;
  else p.kicksBlue += 1;
  // First to 3 wins; after 5 rounds each, sudden death decides.
  const r = p.kicksRed;
  const b = p.kicksBlue;
  let winner = null;
  if (p.goalsRed >= MATCH.penaltyTarget && p.goalsRed > p.goalsBlue) winner = 'MERAH';
  else if (p.goalsBlue >= MATCH.penaltyTarget && p.goalsBlue > p.goalsRed) winner = 'BIRU';
  else if (r >= MATCH.penaltyMaxRounds && b >= MATCH.penaltyMaxRounds && r === b) {
    if (p.goalsRed !== p.goalsBlue) winner = p.goalsRed > p.goalsBlue ? 'MERAH' : 'BIRU';
  }
  if (winner) {
    world.winner = winner;
    world.phase = 'over';
    world.phaseTimer = 0;
    world.penalty = p;
    return;
  }
  p.turn = p.turn === 'red' ? 'blue' : 'red';
  setupPenaltyKick(world);
}

function movePlayer(player, dt) {
  const speed = player.sprint && player.stamina > 0 ? PLAYER.sprintSpeed : PLAYER.speed;
  if (player.sprint && (player.moveX !== 0 || player.moveY !== 0)) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
  } else {
    player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }
  const targetVx = player.moveX * speed;
  const targetVy = player.moveY * speed;
  player.vx += (targetVx - player.vx) * Math.min(1, PLAYER.accel * dt / speed);
  player.vy += (targetVy - player.vy) * Math.min(1, PLAYER.accel * dt / speed);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(PITCH.x + PLAYER.radius, Math.min(PITCH.x + PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PITCH.y + PLAYER.radius, Math.min(PITCH.y + PITCH.height - PLAYER.radius, player.y));
  if (player.moveX !== 0) player.facing = player.moveX > 0 ? 1 : -1;
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

function separatePlayers(squads) {
  const all = [...squads[0].players, ...squads[1].players];
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Who is carrying the ball right now, if anyone. */
function ballCarrier(world) {
  for (const squad of world.squads) {
    for (const player of squad.players) {
      if (player.kickCooldown > 0) continue;
      const d = Math.hypot(player.x - world.ball.x, player.y - world.ball.y);
      if (d < PLAYER.controlRadius && Math.hypot(world.ball.vx, world.ball.vy) < 420) return player;
    }
  }
  return null;
}

function humanKick(world, input) {
  const player = world.controlled;
  if (!player || player.kickCooldown > 0) return;
  const goal = attackGoalCentre(world.squads[0].def);
  const aim = input.aimPoint ?? { x: goal.x, y: goal.y };
  // A click near a teammate is a pass; anywhere else, a shot at the goal.
  const isShot = !input.aimPoint || Math.abs(aim.x - goal.x) < 320;
  kickBall(world.ball, aim.x, aim.y, isShot ? BALL.shootSpeed : BALL.passSpeed);
  player.kickCooldown = PLAYER.kickCooldown;
  input.aimPoint = null;
}

function stepPlay(world, dt, input, autopilot) {
  world.elapsed += dt;
  // The human's player: nearest Red Rockets outfielder to the ball.
  world.controlled = nearestOutfieldPlayer(world.squads[0], world.ball);
  const controlled = world.controlled;
  // Who has the ball right now (computed before anyone moves this tick).
  const carrierBefore = ballCarrier(world);
  if (autopilot) {
    driveAiPlayer(controlled, world.squads[0], world.squads[1], world.ball, world.rng, null, carrierBefore);
  } else if (input) {
    controlled.moveX = input.moveX;
    controlled.moveY = input.moveY;
    controlled.sprint = input.sprint;
    world.aimPoint = { x: input.mouseX, y: input.mouseY };
  }
  for (const squad of world.squads) {
    const foe = squad === world.squads[0] ? world.squads[1] : world.squads[0];
    for (const player of squad.players) {
      driveAiPlayer(player, squad, foe, world.ball, world.rng, autopilot ? null : controlled, carrierBefore);
    }
  }
  // A keeper that ends up with the ball clears it upfield — but only when
  // the ball is actually his (slow enough to hold). A shot flying past him
  // at full pace is not his to clear.
  for (const squad of world.squads) {
    const keeper = squad.players[0];
    const d = Math.hypot(keeper.x - world.ball.x, keeper.y - world.ball.y);
    const ballSlow = Math.hypot(world.ball.vx, world.ball.vy) < 420;
    if (ballSlow && d < PLAYER.controlRadius && keeper.kickCooldown <= 0) {
      const goal = attackGoalCentre(squad.def);
      kickBall(world.ball, goal.x, PITCH.y + PITCH.height / 2 + world.rng.range(-120, 120), BALL.passSpeed);
      keeper.kickCooldown = PLAYER.kickCooldown;
    }
  }
  for (const squad of world.squads) {
    for (const player of squad.players) movePlayer(player, dt);
  }
  separatePlayers(world.squads);

  // Ball carrying: a slow ball next to a player sticks to their feet.
  const carrier = ballCarrier(world);
  if (carrier) {
    const fx = carrier.facing;
    world.ball.x = carrier.x + fx * 22;
    world.ball.y = carrier.y + 6;
    world.ball.vx = carrier.vx;
    world.ball.vy = carrier.vy;
    if (!autopilot && input && carrier === controlled && input.consumeKick()) humanKick(world, input);
  } else {
    if (!autopilot && input) input.consumeKick();
  }
  if (!carrier) {
    const scorer = stepBall(world.ball, dt);
    if (scorer) return scorer;
  }
  return null;
}

/**
 * Advance the match one tick. `input` is the live keyboard/mouse state (null
 * in screenshot autopilot), `autopilot` drives the human's player as AI.
 */
export function stepMatch(world, dt, input, autopilot) {
  world.time += dt;
  world.cheer = Math.max(0, world.cheer - dt * 0.45);
  if (world.phase === 'title') {
    if (!autopilot && input && input.consumeKick()) startMatch(world);
    return;
  }
  if (world.phase === 'kickoff') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) world.phase = 'play';
    return;
  }
  if (world.phase === 'play') {
    const scorer = stepPlay(world, dt, input, autopilot);
    if (scorer) {
      world.score[scorer] += 1;
      world.lastScorer = scorer;
      world.goalText = scorer === 'red' ? 'Red Rockets mencetak gol!' : 'Blue Waves mencetak gol!';
      world.cheer = 1;
      world.phase = 'goal';
      world.phaseTimer = MATCH.goalPauseSeconds;
      return;
    }
    if (world.elapsed >= MATCH.durationSeconds) {
      world.phase = 'fulltime';
      world.phaseTimer = 2;
    }
    return;
  }
  if (world.phase === 'goal') {
    world.phaseTimer -= dt;
    // Let the ball settle in the net while the crowd cheers.
    stepBall(world.ball, dt);
    if (world.phaseTimer <= 0) {
      if (world.elapsed >= MATCH.durationSeconds) {
        world.phase = 'fulltime';
        world.phaseTimer = 2;
      } else {
        // The conceding team kicks off.
        beginKickoff(world, world.lastScorer === 'red' ? 'blue' : 'red');
      }
    }
    return;
  }
  if (world.phase === 'fulltime') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      if (world.score.red === world.score.blue) beginPenalties(world);
      else {
        world.winner = world.score.red > world.score.blue ? 'MERAH' : 'BIRU';
        world.phase = 'over';
      }
    }
    return;
  }
  if (world.phase === 'penalty') {
    const p = world.penalty;
    if (p.stage === 'setup') {
      p.timer -= dt;
      const humanTurn = !autopilot && p.turn === 'red';
      if (humanTurn) {
        if (input && input.consumeKick()) {
          takePenaltyKick(world, input.aimPoint ? { x: input.aimPoint.x, y: input.aimPoint.y, miss: false } : null);
          if (input) input.aimPoint = null;
        }
      } else if (p.timer <= 0) {
        takePenaltyKick(world, null);
      }
      return;
    }
    if (p.stage === 'flight') {
      stepBall(world.ball, dt);
      // The keeper dives while the ball flies.
      const keeper = world.squads[p.turn === 'red' ? 1 : 0].players[0];
      keeper.y += p.dive * 260 * dt;
      p.timer -= dt;
      if (p.timer <= 0) finishPenaltyKick(world);
    }
    return;
  }
  // 'over': the final whistle has gone; nothing moves but the crowd.
}

export { STEP };
