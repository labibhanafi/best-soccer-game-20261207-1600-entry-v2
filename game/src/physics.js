// Senja Strikers — the ball and the bodies: movement, trapping, kicking,
// tackles, and the moment the ball crosses the line.
import { BALL, PITCH, PLAYER } from './config.js';

export function makeBall(x, y) {
  return { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null, trail: [] };
}

export function makePlayer(team, index, role, x, y) {
  return {
    team, index, role, x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    stamina: PLAYER.staminaMax,
    facing: team === 'ember' ? 0 : Math.PI,
    hasBall: false, tackleCooldownMs: 0,
    flashMs: 0, // brief highlight after a touch
  };
}

function clampToPitch(p, margin) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.width - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, p.y));
}

export function movePlayer(p, dx, dy, dt, sprinting) {
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  const tired = p.stamina < PLAYER.tiredBelow;
  const factor = tired ? 0.72 : 1;
  p.vx += dx * PLAYER.accel * factor * dt;
  p.vy += dy * PLAYER.accel * factor * dt;
  const cap = speed * factor;
  const v = Math.hypot(p.vx, p.vy);
  if (v > cap) { p.vx = (p.vx / v) * cap; p.vy = (p.vy / v) * cap; }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(PLAYER.friction, dt * 60);
  p.vy *= Math.pow(PLAYER.friction, dt * 60);
  if (dx !== 0 || dy !== 0) p.facing = Math.atan2(dy, dx);
  clampToPitch(p, PLAYER.radius);
  if (sprinting && (dx !== 0 || dy !== 0)) {
    p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  if (p.tackleCooldownMs > 0) p.tackleCooldownMs -= dt * 1000;
  if (p.flashMs > 0) p.flashMs -= dt * 1000;
}

// The ball rolls, rises on a shot, and falls back to the grass.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 520 * dt; // gravity pulls a rising shot down
  if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  const drag = Math.pow(BALL.friction, dt * 60);
  ball.vx *= drag; ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed && ball.z === 0) {
    ball.vx = 0; ball.vy = 0;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.shift();
  // Out of bounds sideways: nudge it back in, play never stops for a throw-in.
  if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.4; }
  if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.4; }
  if (ball.x < PITCH.x - PITCH.goalDepth - 6) { ball.x = PITCH.x - PITCH.goalDepth - 6; ball.vx = Math.abs(ball.vx) * 0.4; }
  if (ball.x > PITCH.x + PITCH.width + PITCH.goalDepth + 6) { ball.x = PITCH.x + PITCH.width + PITCH.goalDepth + 6; ball.vx = -Math.abs(ball.vx) * 0.4; }
}

// True when the ball is fully over a goal line, inside the mouth, under the bar.
export function crossedGoalLine(ball) {
  const mouthTop = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2;
  const mouthBottom = PITCH.y + PITCH.height / 2 + PITCH.goalMouth / 2;
  const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
  const underBar = ball.z < BALL.crossbarHeight;
  // Ember defends the left goal and attacks right: crossing the left line
  // scores for Tide, crossing the right line scores for Ember.
  if (ball.x < PITCH.x - 2 && inMouth && underBar) return 'tide';
  if (ball.x > PITCH.x + PITCH.width + 2 && inMouth && underBar) return 'ember';
  return null;
}

// A loose ball is trapped by the nearest player who reaches it.
export function trapLooseBall(ball, players) {
  if (ball.owner) return null;
  let best = null, bestD = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER.controlRadius && d < bestD && ball.z < 26) { best = p; bestD = d; }
  }
  if (best) {
    ball.owner = best; best.hasBall = true;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    ball.lastTouch = best.team;
    best.flashMs = 220;
  }
  return best;
}

// A defender's lunge: close enough, off cooldown, and the carrier loses it.
export function tryTackle(defender, ball, rng) {
  if (!ball.owner || ball.owner.team === defender.team) return false;
  if (defender.tackleCooldownMs > 0) return false;
  const d = Math.hypot(defender.x - ball.x, defender.y - ball.y);
  if (d > PLAYER.tackleRadius + 6) return false;
  defender.tackleCooldownMs = 700;
  if (rng() < 0.62) {
    const carrier = ball.owner;
    carrier.hasBall = false;
    ball.owner = null;
    const a = Math.atan2(defender.y - carrier.y, defender.x - carrier.x) + (rng() - 0.5) * 1.2;
    ball.vx = Math.cos(a) * 260; ball.vy = Math.sin(a) * 260;
    ball.lastTouch = defender.team;
    return true;
  }
  return false;
}

export function kickBall(ball, from, angle, power, rise) {
  ball.owner = null; from.hasBall = false;
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.vz = rise;
  ball.lastTouch = from.team;
  from.flashMs = 220;
  // The ball leaves the foot slightly ahead of the kicker.
  ball.x = from.x + Math.cos(angle) * (PLAYER.radius + BALL.radius + 2);
  ball.y = from.y + Math.sin(angle) * (PLAYER.radius + BALL.radius + 2);
}

// Keep the carrier's ball glued to their feet, a step ahead of them.
export function carryBall(ball, carrier) {
  ball.x = carrier.x + Math.cos(carrier.facing) * (PLAYER.radius + 4);
  ball.y = carrier.y + Math.sin(carrier.facing) * (PLAYER.radius + 4);
  ball.z = 0; ball.vx = 0; ball.vy = 0; ball.vz = 0;
}
