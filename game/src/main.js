// Senja Strikers — the match itself: phases, the human captain, kick-offs,
// goals, the clock, and the scripted scenes and tests that run the game
// through its real input path.
import { FORMATION, MATCH, PITCH, PLAYER, TEAMS, VIEW } from './config.js';
import { mulberry32, range } from './rng.js';
import { createInput } from './input.js';
import { stepAi, formationSpot } from './ai.js';
import { carryBall, crossedGoalLine, kickBall, makeBall, makePlayer, movePlayer, stepBall, trapLooseBall } from './physics.js';
import { draw } from './render.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 11);
const rng = mulberry32(seed);
const audio = createAudio();
const input = createInput(canvas);

window.__senjaErrors = [];
window.addEventListener('error', (event) => {
  window.__senjaErrors.push(String(event.message || event.error || 'error'));
});

function buildPlayers() {
  const players = [];
  for (const team of ['ember', 'tide']) {
    const attackRight = team === 'ember';
    FORMATION.forEach((slot, index) => {
      const spot = formationSpot(team, index, attackRight);
      players.push(makePlayer(team, index, slot.role, spot.x, spot.y));
    });
  }
  return players;
}

const game = {
  players: buildPlayers(),
  ball: makeBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2),
  score: { ember: 0, tide: 0 },
  clockMs: MATCH.durationSeconds * 1000,
  phase: 'title',
  banner: null,
  flowPasses: 0,
  controlled: null,
  lastAiDecisionMs: 0,
  lastPassMs: 0,
  dt: 0,
  frozen: false,
  crowdCheer: 0,
  kickoffTeam: 'ember',
  goalTimerMs: 0,
  kickoffTimerMs: 0,
  moveTarget: null,
  expectPassTeam: null,
  rng,
  onKick(kind) {
    if (kind === 'shoot') audio.kick(1);
    else audio.pass();
  },
};

game.controlled = game.players.find((p) => p.team === 'ember' && p.index === 3);
window.__senja = game;

function resetPositions(kickoffTeam) {
  game.players = buildPlayers();
  game.controlled = game.players.find((p) => p.team === 'ember' && p.index === 3);
  const kicker = game.players.find((p) => p.team === kickoffTeam && p.index === 3);
  game.ball = makeBall(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2);
  game.ball.owner = kicker;
  kicker.hasBall = true;
  kicker.facing = kickoffTeam === 'ember' ? 0 : Math.PI;
  game.ball.lastTouch = kickoffTeam;
  game.expectPassTeam = null;
  game.moveTarget = null;
}

function startKickoff(team, bannerTitle, bannerSub) {
  resetPositions(team);
  game.phase = 'kickoff';
  game.banner = { title: bannerTitle, sub: bannerSub };
  game.kickoffTimerMs = MATCH.kickoffCountdownMs;
}

function startMatch() {
  game.score = { ember: 0, tide: 0 };
  game.clockMs = Number(params.get('clock') || MATCH.durationSeconds) * 1000;
  game.flowPasses = 0;
  game.kickoffTeam = 'ember';
  audio.unlock();
  audio.whistle(false);
  startKickoff('ember', 'KICK OFF', 'Ember FC to start — the dusk derby is on');
}

function onGoal(team) {
  game.score[team] += 1;
  game.phase = 'goal';
  game.goalTimerMs = MATCH.goalCelebrationMs;
  game.crowdCheer = 1;
  game.flowPasses = 0;
  const scorer = TEAMS[team].full;
  game.banner = {
    title: 'GOAL!',
    sub: `${scorer} score — ${game.score.ember} – ${game.score.tide}`,
    team,
  };
  audio.cheer();
  audio.whistle(false);
  statusEl.textContent = `Goal for ${scorer}. ${game.score.ember} ${game.score.tide}.`;
}

function endMatch() {
  game.phase = 'fulltime';
  game.crowdCheer = 0;
  audio.whistle(true);
  const { ember, tide } = game.score;
  statusEl.textContent = ember === tide ? 'Full time: a draw.' : `Full time: ${ember > tide ? 'Ember FC' : 'Tide FC'} win ${ember} ${tide}.`;
}

// ---- the human captain -------------------------------------------------

function bestPassTarget(me) {
  const mates = game.players.filter((p) => p.team === me.team && p !== me && p.role !== 'GK');
  const attackRight = me.team === 'ember';
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - me.x, dy = m.y - me.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx * Math.cos(me.facing) + dy * Math.sin(me.facing)) / d;
    const upfield = attackRight ? dx / d : -dx / d;
    const score = align * 1.4 + upfield * 0.8 - d / 900;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function humanPass(me) {
  const target = bestPassTarget(me);
  if (!target) return;
  const lead = 0.45;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const aim = Math.atan2(ty - me.y, tx - me.x);
  game.expectPassTeam = me.team;
  kickBall(game.ball, me, aim, PLAYER.passPower, 0);
  audio.pass();
}

function humanShoot(me) {
  const attackRight = me.team === 'ember';
  const goalX = attackRight ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const tired = me.stamina < PLAYER.tiredBelow;
  const spread = Math.max(0.08, 0.30 - 0.035 * game.flowPasses) + (tired ? 0.12 : 0);
  const corner = range(rng, -1, 1) * (PITCH.goalMouth / 2 - 24);
  const aim = Math.atan2(goalY + corner - me.y, goalX - me.x) + range(rng, -spread, spread) * 0.4;
  const power = PLAYER.shootPower * (tired ? 0.8 : 1);
  game.expectPassTeam = null;
  kickBall(game.ball, me, aim, power, range(rng, 90, 150));
  audio.kick(1);
}

function switchControl() {
  const outfield = game.players.filter((p) => p.team === 'ember' && p.role !== 'GK');
  const nearest = outfield.reduce((a, b) =>
    (Math.hypot(a.x - game.ball.x, a.y - game.ball.y) < Math.hypot(b.x - game.ball.x, b.y - game.ball.y) ? a : b));
  game.controlled = nearest;
}

function stepHuman(dt, actions) {
  const me = game.controlled;
  if (!me) return;
  if (actions.switch) switchControl();
  if (actions.restart && game.phase === 'fulltime') { startMatch(); return; }
  if (game.phase !== 'play') return;

  // Mouse: click to pass at a spot, or run toward it when off the ball.
  if (actions.click) {
    if (me.hasBall) {
      const aim = Math.atan2(actions.clickY - me.y, actions.clickX - me.x);
      game.expectPassTeam = me.team;
      kickBall(game.ball, me, aim, PLAYER.passPower, 0);
      audio.pass();
    } else {
      game.moveTarget = { x: actions.clickX, y: actions.clickY, until: performance.now() + 900 };
    }
  }
  if (actions.pass && me.hasBall) humanPass(me);
  if (actions.shoot && me.hasBall) humanShoot(me);

  let mx = input.moveX, my = input.moveY;
  if (game.moveTarget && performance.now() < game.moveTarget.until && mx === 0 && my === 0) {
    const dx = game.moveTarget.x - me.x, dy = game.moveTarget.y - me.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) { mx = dx / d; my = dy / d; } else game.moveTarget = null;
  }
  movePlayer(me, mx, my, dt, input.sprint && (mx !== 0 || my !== 0));
}

// ---- the loop -----------------------------------------------------------

let lastNow = performance.now();

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastNow) / 1000);
  lastNow = nowMs;
  const actions = input.consume();

  if (game.phase === 'title' && actions.start) {
    audio.unlock();
    startMatch();
  }

  if (!game.frozen) {
    if (game.phase === 'kickoff') {
      game.kickoffTimerMs -= dt * 1000;
      if (game.kickoffTimerMs <= 0) { game.phase = 'play'; game.banner = null; }
    } else if (game.phase === 'goal') {
      game.goalTimerMs -= dt * 1000;
      game.crowdCheer = Math.max(0, game.crowdCheer - dt * 0.4);
      if (game.goalTimerMs <= 0) {
        game.crowdCheer = 0;
        const conceded = game.banner && game.banner.team === 'ember' ? 'tide' : 'ember';
        startKickoff(conceded, 'KICK OFF', `${TEAMS[conceded].full} restart after the goal`);
      }
    } else if (game.phase === 'play') {
      game.clockMs -= dt * 1000;
      if (game.clockMs <= 0) { game.clockMs = 0; endMatch(); }
    }

    if (game.phase === 'play' || game.phase === 'goal') {
      stepHuman(dt, actions);
      stepAi(game, dt, nowMs, rng);
      const carrier = game.ball.owner;
      if (carrier) carryBall(game.ball, carrier);
      else stepBall(game.ball, dt);
      if (!game.ball.owner) {
        const trapped = trapLooseBall(game.ball, game.players);
        if (trapped) {
          if (game.expectPassTeam && trapped.team === game.expectPassTeam) {
            game.flowPasses += 1;
          } else if (game.expectPassTeam && trapped.team !== game.expectPassTeam) {
            game.flowPasses = 0;
          }
          game.expectPassTeam = null;
          if (trapped.team === 'ember' && trapped.role !== 'GK') game.controlled = trapped;
        }
      }
      const scorer = crossedGoalLine(game.ball);
      if (scorer && game.phase === 'play') onGoal(scorer);
    }
    if (game.phase === 'fulltime' && actions.restart) startMatch();
  }

  const cheer = Math.max(audio.cheerLevel, game.crowdCheer);
  draw(ctx, game, nowMs, cheer);
  requestAnimationFrame(frame);
}

// ---- scripted scenes (screenshots) and tests ---------------------------

function placeForShot(name) {
  game.frozen = true;
  resetPositions('ember');
  if (name === 'cover') {
    // Kick-off shape: both teams set, ball at the centre spot, clock running.
    game.phase = 'play';
    game.clockMs = 107000;
    game.ball.owner = game.players.find((p) => p.team === 'ember' && p.index === 3);
    game.ball.owner.hasBall = true;
  } else if (name === 'attack') {
    // Ember are 1-0 up and pouring forward; the captain is about to shoot.
    game.phase = 'play';
    game.score = { ember: 1, tide: 0 };
    game.clockMs = 58000;
    game.flowPasses = 3;
    const fw = game.players.find((p) => p.team === 'ember' && p.index === 4);
    const gk = game.players.find((p) => p.team === 'tide' && p.index === 0);
    fw.x = PITCH.x + PITCH.width - 300; fw.y = PITCH.y + PITCH.height / 2 - 40;
    fw.facing = 0; fw.hasBall = true;
    game.ball.owner = fw;
    game.controlled = fw;
    gk.x = PITCH.x + PITCH.width - 26; gk.y = PITCH.y + PITCH.height / 2 + 30;
    const df = game.players.find((p) => p.team === 'tide' && p.index === 1);
    df.x = PITCH.x + PITCH.width - 190; df.y = PITCH.y + PITCH.height / 2 - 110;
  } else if (name === 'goal') {
    // The ball has just crossed the line; the crowd is on its feet.
    game.phase = 'goal';
    game.score = { ember: 2, tide: 1 };
    game.clockMs = 34000;
    game.crowdCheer = 1;
    game.banner = { title: 'GOAL!', sub: 'Ember FC score — 2 – 1', team: 'ember' };
    game.ball.x = PITCH.x + PITCH.width + 16;
    game.ball.y = PITCH.y + PITCH.height / 2 - 20;
    game.ball.owner = null;
    const fw = game.players.find((p) => p.team === 'ember' && p.index === 4);
    fw.x = PITCH.x + PITCH.width - 190; fw.y = PITCH.y + PITCH.height / 2 - 60;
  } else if (name === 'fulltime') {
    // The derby is done: 3-2 to Ember under the lights.
    game.phase = 'fulltime';
    game.score = { ember: 3, tide: 2 };
    game.clockMs = 0;
    game.ball.x = PITCH.x + PITCH.width / 2 + 120;
    game.ball.y = PITCH.y + PITCH.height / 2 + 60;
    game.ball.owner = null;
  }
  // Frozen scenes skip the loop's carry step, so put the ball at its
  // owner's feet here, or it would sit at the centre spot.
  if (game.ball.owner) carryBall(game.ball, game.ball.owner);
  // One synchronous paint so the very first frame is already the scene.
  draw(ctx, game, performance.now(), Math.max(audio.cheerLevel, game.crowdCheer));
  window.__senjaReady = true;
}

function dispatchKey(code) {
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));
  setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true, cancelable: true })), 90);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTest(kind) {
  const result = { kind, passed: false, detail: '' };
  try {
    if (kind === 'win') {
      // Ember captain with the ball on the edge of the box; shoot with X
      // through the real key handler, up to four attempts.
      game.frozen = false;
      startMatch();
      await sleep(1200); // let the kick-off countdown finish
      for (let attempt = 1; attempt <= 4 && game.score.ember === 0; attempt++) {
        const fw = game.players.find((p) => p.team === 'ember' && p.index === 4);
        const gk = game.players.find((p) => p.team === 'tide' && p.index === 0);
        fw.x = PITCH.x + PITCH.width - 250; fw.y = PITCH.y + PITCH.height / 2 - 30;
        fw.facing = 0; fw.vx = 0; fw.vy = 0; fw.stamina = PLAYER.staminaMax;
        gk.x = PITCH.x + PITCH.width - 20; gk.y = PITCH.y + PITCH.height / 2 + 80;
        game.ball.owner = fw; fw.hasBall = true; game.controlled = fw;
        game.phase = 'play';
        dispatchKey('KeyX');
        await sleep(1600);
        if (game.phase === 'goal') await sleep(2700); // let the celebration run out
      }
      result.passed = game.score.ember >= 1;
      result.detail = `Ember ${game.score.ember} – ${game.score.tide} after scripted shots (win path)`;
    } else if (kind === 'lose') {
      // Tide's forward has the ball in our box and the AI does the rest.
      game.frozen = false;
      startMatch();
      await sleep(1200);
      const fw = game.players.find((p) => p.team === 'tide' && p.index === 4);
      fw.x = PITCH.x + 250; fw.y = PITCH.y + PITCH.height / 2 + 20;
      fw.facing = Math.PI; fw.vx = 0; fw.vy = 0;
      game.ball.owner = fw; fw.hasBall = true;
      game.phase = 'play';
      const deadline = Date.now() + 12000;
      while (Date.now() < deadline && game.score.tide === 0) {
        if (game.phase === 'play' && !game.ball.owner) {
          // The AI lost it or missed: give it back, closer in.
          fw.x = PITCH.x + 210; fw.y = PITCH.y + PITCH.height / 2;
          game.ball.owner = fw; fw.hasBall = true;
          game.ball.x = fw.x; game.ball.y = fw.y;
        }
        await sleep(400);
      }
      result.passed = game.score.tide >= 1;
      result.detail = `Ember ${game.score.ember} – ${game.score.tide} after Tide attack (lose path)`;
    } else if (kind === 'fulltime') {
      game.frozen = false;
      startMatch();
      game.clockMs = 3000;
      await sleep(4500);
      result.passed = game.phase === 'fulltime';
      result.detail = `phase=${game.phase} score=${game.score.ember}-${game.score.tide} (match ends)`;
    }
  } catch (err) {
    result.detail = `exception: ${err.message}`;
  }
  result.consoleErrors = window.__senjaErrors.length;
  if (window.__senjaErrors.length > 0) result.passed = false;
  window.__senjaTest = result;
  return result;
}

const shot = params.get('shot');
const test = params.get('test');
if (shot) {
  placeForShot(shot);
  requestAnimationFrame(frame);
} else if (test) {
  requestAnimationFrame(frame);
  window.__senjaReady = true;
  runTest(test);
} else {
  requestAnimationFrame(frame);
  window.__senjaReady = true;
}
