// Teams and players: build the two squads, their formations, kickoff spots
// and per-player state (stamina, kick cooldown, role).
import { FORMATIONS, PITCH, PLAYER, TEAMS } from './config.js';

const ROLES = ['Kiper', 'Bek', 'Bek', 'Gelandang', 'Penyerang'];
const NUMBERS = [1, 2, 3, 7, 9];

export function createPlayer(team, index, x, y) {
  return {
    team: team.id,
    index,
    number: NUMBERS[index],
    role: ROLES[index],
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    stamina: PLAYER.staminaMax,
    kickCooldown: 0,
    hasBall: false,
    // Where the player is running right now (set by AI or the human).
    moveX: 0,
    moveY: 0,
    sprint: false,
    facing: team.attacksRight ? 1 : -1,
  };
}

/** Place a whole team on the pitch from its formation. */
export function createTeam(teamDef, formation) {
  const players = [];
  for (let i = 0; i < formation.length; i += 1) {
    const [fx, fy] = formation[i];
    players.push(
      createPlayer(teamDef, i, PITCH.x + fx * PITCH.width, PITCH.y + fy * PITCH.height),
    );
  }
  return { def: teamDef, players };
}

export function createSquads() {
  return [
    createTeam(TEAMS[0], FORMATIONS.attackRight),
    createTeam(TEAMS[1], FORMATIONS.attackLeft),
  ];
}

/** Move every player back to kickoff spots; the conceding team kicks off. */
export function resetSquadsForKickoff(squads, kickingTeamId) {
  for (const squad of squads) {
    const formation = squad.def.attacksRight ? FORMATIONS.attackRight : FORMATIONS.attackLeft;
    for (let i = 0; i < squad.players.length; i += 1) {
      const [fx, fy] = formation[i];
      const p = squad.players[i];
      p.x = PITCH.x + fx * PITCH.width;
      p.y = PITCH.y + fy * PITCH.height;
      p.homeX = p.x;
      p.homeY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.moveX = 0;
      p.moveY = 0;
      p.sprint = false;
      p.hasBall = false;
      p.kickCooldown = 0;
    }
  }
  // The two forwards stand beside the ball at the centre spot.
  const kickers = squads.map((s) => s.players[4]);
  const kicker = kickers[kickingTeamId === 'red' ? 0 : 1];
  kicker.x = PITCH.x + PITCH.width / 2 + (kickingTeamId === 'red' ? -26 : 26);
  kicker.y = PITCH.y + PITCH.height / 2;
  kicker.homeX = kicker.x;
  kicker.homeY = kicker.y;
  return kicker;
}

/** The outfield player of a team nearest the ball (the one the human drives). */
export function nearestOutfieldPlayer(squad, ball) {
  let best = null;
  let bestDist = Infinity;
  for (let i = 1; i < squad.players.length; i += 1) {
    const p = squad.players[i];
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Goal the team attacks: its centre, for aiming shots. */
export function attackGoalCentre(teamDef) {
  const x = teamDef.attacksRight ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** Goal the team defends: its centre, for the goalkeeper to guard. */
export function defendGoalCentre(teamDef) {
  const x = teamDef.attacksRight ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}
