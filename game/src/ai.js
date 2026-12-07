// Senja Strikers — the other nine players: teammates who hold shape and
// support the carrier, opponents who press, mark, and shoot, and two
// goalkeepers who guard their line and dive at shots.
import { AI, FORMATION, PITCH, PLAYER } from './config.js';
import { kickBall, movePlayer, tryTackle } from './physics.js';
import { range } from './rng.js';

export function formationSpot(team, index, attackRight) {
  const f = FORMATION[index];
  const fx = attackRight ? f.x : 1 - f.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + f.y * PITCH.height,
  };
}

// Where a player should be right now, given who has the ball.
function desiredSpot(player, game, rng) {
  const { ball } = game;
  const attackRight = player.team === 'ember';
  const home = formationSpot(player.team, player.index, attackRight);
  const myTeamHasIt = ball.owner && ball.owner.team === player.team;
  const iAmCarrier = ball.owner === player;

  if (player.role === 'GK') {
    // Shuffle along the line with the ball, dive out only for a close shot.
    const goalX = attackRight ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
    const cy = PITCH.y + PITCH.height / 2;
    const trackY = cy + (ball.y - cy) * 0.42;
    if (!ball.owner && Math.hypot(ball.x - goalX, ball.y - trackY) < 190 && ball.z < 20) {
      return { x: ball.x, y: ball.y, urgent: true };
    }
    return { x: goalX, y: trackY, urgent: false };
  }

  if (iAmCarrier) return { x: player.x, y: player.y, urgent: false }; // human or AI drives

  if (myTeamHasIt) {
    // Support: push up, keep a passing lane open, never crowd the carrier.
    const carrier = ball.owner;
    const dir = attackRight ? 1 : -1;
    let x = home.x + dir * 130;
    let y = home.y;
    const dCarrier = Math.hypot(x - carrier.x, y - carrier.y);
    if (dCarrier < AI.supportDistance) {
      const a = Math.atan2(y - carrier.y, x - carrier.x);
      x = carrier.x + Math.cos(a) * AI.supportDistance;
      y = carrier.y + Math.sin(a) * AI.supportDistance;
    }
    // One forward makes a run behind the defence.
    if (player.role === 'FW' && player.index === 4) x = home.x + dir * 260;
    return { x, y: Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.height - 30, y)), urgent: false };
  }

  // Defending: the nearest outfielder presses the carrier, the rest mark up.
  const carrier = ball.owner;
  const opponents = game.players.filter((p) => p.team === player.team && p.role !== 'GK');
  const nearest = opponents.reduce((a, b) =>
    (Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b));
  if (player === nearest) {
    const d = Math.hypot(ball.x - player.x, ball.y - player.y);
    if (d < AI.pressRadius * 2.2) return { x: ball.x, y: ball.y, urgent: true };
  }
  // Mark the space between the ball and our goal.
  const goalX = attackRight ? PITCH.x : PITCH.x + PITCH.width;
  const cy = PITCH.y + PITCH.height / 2;
  const t = 0.35;
  return {
    x: home.x + (ball.x - home.x) * t * 0.5 + (goalX - home.x) * 0.08,
    y: home.y + (ball.y - home.y) * t,
    urgent: false,
  };
}

function steerToward(player, target, dt, sprint) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { movePlayer(player, 0, 0, dt, false); return; }
  movePlayer(player, dx / d, dy / d, dt, sprint && d > 60);
}

// What the AI does when it has the ball: pass, shoot, or dribble upfield.
function aiWithBall(player, game, rng, nowMs) {
  const { ball } = game;
  const attackRight = player.team === 'ember';
  const goalX = attackRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const mates = game.players.filter((p) => p.team === player.team && p !== player && p.role !== 'GK');
  const nearestFoe = game.players
    .filter((p) => p.team !== player.team)
    .reduce((a, b) => (Math.hypot(a.x - player.x, a.y - player.y) < Math.hypot(b.x - player.x, b.y - player.y) ? a : b));
  const foeDist = Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y);

  if (game.lastAiDecisionMs + AI.decideEveryMs < nowMs) {
    game.lastAiDecisionMs = nowMs;
    game.aiPlan = game.aiPlan || {};
    // Shoot when close and the lane is there; a tired shooter still tries from closer in.
    const tired = player.stamina < PLAYER.tiredBelow;
    const shootAt = tired ? AI.shootRange * 0.7 : AI.shootRange;
    if (distGoal < shootAt && foeDist > 34) {
      const aim = Math.atan2(goalY + range(rng, -70, 70) - player.y, goalX - player.x);
      const power = PLAYER.shootPower * (tired ? 0.8 : 1);
      kickBall(ball, player, aim, power, range(rng, 90, 170));
      game.onKick('shoot');
      return;
    }
    // Pass when pressed, or to switch play when a mate is wide open upfield.
    const openMate = mates
      .map((m) => ({ m, d: Math.hypot(m.x - player.x, m.y - player.y), up: attackRight ? m.x - player.x : player.x - m.x }))
      .filter((o) => o.d > 90 && o.up > 40)
      .sort((a, b) => b.up - a.up)[0];
    if ((foeDist < 55 || openMate) && game.lastPassMs + AI.passCooldownMs < nowMs) {
      const target = openMate ? openMate.m : mates[0];
      if (target) {
        game.lastPassMs = nowMs;
        const lead = 0.55; // pass ahead of the runner
        const tx = target.x + target.vx * lead;
        const ty = target.y + target.vy * lead;
        const aim = Math.atan2(ty - player.y, tx - player.x);
        kickBall(ball, player, aim, PLAYER.passPower, 0);
        game.onKick('pass');
        game.flowPasses += 1;
        return;
      }
    }
  }
  // Otherwise dribble upfield, away from the nearest defender.
  const away = Math.atan2(player.y - nearestFoe.y, player.x - nearestFoe.x);
  const up = attackRight ? 0 : Math.PI;
  const dir = (Math.cos(up) * 0.7 + Math.cos(away) * 0.5);
  const dirY = (Math.sin(up) * 0.7 + Math.sin(away) * 0.5);
  const len = Math.hypot(dir, dirY) || 1;
  const sprint = distGoal > 420 && player.stamina > 40;
  movePlayer(player, dir / len, dirY / len, game.dt, sprint);
}

export function stepAi(game, dt, nowMs, rng) {
  game.dt = dt;
  for (const player of game.players) {
    if (player === game.controlled) continue; // the human drives this one
    if (game.ball.owner === player) {
      aiWithBall(player, game, rng, nowMs);
      continue;
    }
    const spot = desiredSpot(player, game, rng);
    steerToward(player, spot, dt, spot.urgent);
    if (game.ball.owner && game.ball.owner.team !== player.team) {
      tryTackle(player, game.ball, rng);
    }
  }
}
