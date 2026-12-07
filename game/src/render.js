// Senja Strikers — everything the eye sees: a dusk sky, two stands full of
// supporters, a striped pitch with its markings and goals, ten readable
// players, a ball that reads at speed, and a scoreboard built to survive
// being shrunk to a 768px contact sheet.
import { BALL, CROWD, PITCH, PLAYER, TEAMS, VIEW } from './config.js';

function hash01(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#2a1650');
  g.addColorStop(0.45, '#7a2d63');
  g.addColorStop(0.75, '#e2603a');
  g.addColorStop(1, '#2a1650');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Low sun, sinking behind the far stand.
  const sun = ctx.createRadialGradient(1010, 96, 4, 1010, 96, 90);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 150, 80, 0.55)');
  sun.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(900, 0, 220, 200);
  ctx.fillStyle = '#ffd682';
  ctx.beginPath(); ctx.arc(1010, 96, 26, 0, Math.PI * 2); ctx.fill();
}

function drawStands(ctx, cheer, nowMs) {
  const stands = [
    { y: 8, h: 104, flip: false },
    { y: VIEW.height - 96, h: 88, flip: true },
  ];
  for (const stand of stands) {
    ctx.fillStyle = '#241640';
    ctx.fillRect(0, stand.y, VIEW.width, stand.h);
    ctx.fillStyle = '#3a2560';
    ctx.fillRect(0, stand.y + stand.h - 10, VIEW.width, 10);
    for (let r = 0; r < CROWD.rows; r++) {
      for (let c = 0; c < CROWD.cols; c++) {
        const i = r * CROWD.cols + c;
        const x = 24 + c * ((VIEW.width - 48) / (CROWD.cols - 1)) + hash01(i) * 8 - 4;
        let y = stand.y + 18 + r * 26 + hash01(i + 500) * 8;
        const wave = Math.sin(nowMs / 420 + c * 0.55 + r) * 1.5;
        const jump = cheer > 0 ? Math.abs(Math.sin(nowMs / 130 + i * 1.7)) * 12 * cheer : 0;
        y += wave - jump;
        const hue = hash01(i + 900);
        ctx.fillStyle = hue < 0.33 ? '#ff8a3d' : hue < 0.66 ? '#7fe7f2' : hue < 0.85 ? '#ffd23d' : '#f2f2f2';
        ctx.beginPath();
        ctx.arc(x, y, CROWD.dotRadius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Floodlight glow on the stands.
  ctx.fillStyle = 'rgba(255, 240, 200, 0.05)';
  ctx.fillRect(0, 0, VIEW.width, 112);
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  ctx.fillStyle = '#1e7a34';
  ctx.fillRect(x, y, w, h);
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), y + h / 2 - 170, 150, 340);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), y + h / 2 - 96, 62, 192);
    ctx.beginPath(); ctx.arc(bx + dir * 108, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(bx + dir * 108, y + h / 2, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    // Corner arcs.
    ctx.beginPath(); ctx.arc(bx, side === 0 ? y : y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(bx, y + h, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5); ctx.stroke();
  }
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}

function drawGoal(ctx, side) {
  const { x, y, width: w, height: h, goalDepth, goalMouth } = PITCH;
  const gx = side === 0 ? x - goalDepth : x + w;
  const gy = y + h / 2 - goalMouth / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(Math.min(gx, gx + goalDepth), gy, goalDepth, goalMouth);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(Math.min(gx, gx + goalDepth), gy, goalDepth, goalMouth);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    const ny = gy + (i * goalMouth) / 6;
    ctx.beginPath(); ctx.moveTo(Math.min(gx, gx + goalDepth), ny); ctx.lineTo(Math.max(gx, gx + goalDepth), ny); ctx.stroke();
  }
  for (let i = 1; i < 3; i++) {
    const nx = Math.min(gx, gx + goalDepth) + (i * goalDepth) / 3;
    ctx.beginPath(); ctx.moveTo(nx, gy); ctx.lineTo(nx, gy + goalMouth); ctx.stroke();
  }
  // Posts.
  ctx.fillStyle = '#ffd23d';
  ctx.fillRect(side === 0 ? x - 4 : x + w - 2, gy - 4, 6, 10);
  ctx.fillRect(side === 0 ? x - 4 : x + w - 2, gy + goalMouth - 6, 6, 10);
}

function drawPlayer(ctx, p, controlled, nowMs) {
  const team = TEAMS[p.team];
  const tired = p.stamina < PLAYER.tiredBelow;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (controlled === p) {
    ctx.strokeStyle = '#ffd23d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 7, 0, Math.PI * 2); ctx.stroke();
    // Direction arrow.
    const ax = p.x + Math.cos(p.facing) * (PLAYER.radius + 16);
    const ay = p.y + Math.sin(p.facing) * (PLAYER.radius + 16);
    ctx.fillStyle = '#ffd23d';
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(p.facing) * 10, ay + Math.sin(p.facing) * 10);
    ctx.lineTo(ax + Math.cos(p.facing + 2.5) * 8, ay + Math.sin(p.facing + 2.5) * 8);
    ctx.lineTo(ax + Math.cos(p.facing - 2.5) * 8, ay + Math.sin(p.facing - 2.5) * 8);
    ctx.closePath(); ctx.fill();
  }
  // Body: shirt circle, shorts, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath(); ctx.arc(p.x, p.y + 5, PLAYER.radius * 0.72, 0, Math.PI); ctx.fill();
  ctx.fillStyle = team.skin;
  ctx.beginPath(); ctx.arc(p.x, p.y - 3, 7, 0, Math.PI * 2); ctx.fill();
  // Kit number, big enough to read at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.index + 1), p.x, p.y + 2);
  if (p.hasBall) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 3, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.flashMs > 0) {
    ctx.strokeStyle = `rgba(255,210,61,${p.flashMs / 220})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 10, 0, Math.PI * 2); ctx.stroke();
  }
  if (tired && controlled === p) {
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('TIRED', p.x, p.y - PLAYER.radius - 12);
  }
}

function drawBall(ctx, ball) {
  // Motion trail when the ball is flying.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
      ctx.beginPath(); ctx.arc(t.x, t.y - t.z, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Shadow shrinks as the ball climbs.
  const shadowScale = Math.max(0.35, 1 - ball.z / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 4, BALL.radius * shadowScale + 2, 4, 0, 0, Math.PI * 2); ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, by, BALL.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath(); ctx.arc(ball.x - 2, by - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(ball.x + 3.5, by + 3, 2, 0, Math.PI * 2); ctx.fill();
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, game) {
  const cx = VIEW.width / 2;
  const w = 560, h = 78, y = 16;
  ctx.fillStyle = 'rgba(12, 8, 28, 0.88)';
  roundRect(ctx, cx - w / 2, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffd23d';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - w / 2, y, w, h, 14);
  ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // Team names.
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.ember.shirt;
  ctx.fillText('EMBER', cx - 178, y + 30);
  ctx.fillStyle = TEAMS.tide.shirt;
  ctx.fillText('TIDE', cx + 178, y + 30);
  // Score, the biggest thing on the board.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`${game.score.ember}  –  ${game.score.tide}`, cx, y + 32);
  // Clock.
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(formatClock(game.clockMs), cx, y + 64);
  // Flow meter: consecutive passes build the attack.
  if (game.flowPasses > 1) {
    ctx.fillStyle = '#7fe7f2';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`FLOW x${game.flowPasses}`, cx - 178, y + 62);
  }
  // Stamina bar of the controlled player, under the board's left edge.
  const p = game.controlled;
  if (p) {
    const bw = 150, bx = cx - w / 2 + 12, by = y + h + 8;
    ctx.fillStyle = 'rgba(12,8,28,0.75)';
    roundRect(ctx, bx - 6, by - 4, bw + 12, 20, 8); ctx.fill();
    ctx.fillStyle = '#333';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = p.stamina < PLAYER.tiredBelow ? '#ffb020' : '#37d67a';
    ctx.fillRect(bx, by, bw * (p.stamina / PLAYER.staminaMax), 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA', bx + bw + 10, by + 5);
    ctx.textAlign = 'center';
  }
}

function drawBanner(ctx, title, sub, color) {
  const cx = VIEW.width / 2, cy = VIEW.height / 2 - 40;
  ctx.fillStyle = 'rgba(12, 8, 28, 0.82)';
  roundRect(ctx, cx - 330, cy - 74, 660, 148, 18);
  ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 3;
  roundRect(ctx, cx - 330, cy - 74, 660, 148, 18);
  ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, cx, cy - 16);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(sub, cx, cy + 40);
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(12, 8, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('SENJA STRIKERS', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('DUSK DERBY  •  EMBER FC vs TIDE FC  •  5-A-SIDE', VIEW.width / 2, 320);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8d8e8';
  ctx.fillText('WASD / arrows — move      SPACE — pass      X — shoot', VIEW.width / 2, 392);
  ctx.fillText('SHIFT — sprint (drains stamina)      Q — switch player      Click — pass to a spot', VIEW.width / 2, 424);
  ctx.fillText('Build the attack: chained passes raise FLOW and sharpen your shots.', VIEW.width / 2, 456);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 520);
}

function drawControlsHint(ctx) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '15px system-ui, sans-serif';
  const left = 'WASD move · SPACE pass · X shoot · SHIFT sprint · Q switch · R restart';
  const right = 'Senja Strikers — a dusk derby';
  const y = VIEW.height - 22;
  ctx.fillStyle = 'rgba(12, 8, 28, 0.72)';
  const lw = ctx.measureText(left).width;
  const rw = ctx.measureText(right).width;
  roundRect(ctx, 66, y - 13, lw + 20, 26, 9); ctx.fill();
  roundRect(ctx, VIEW.width - 76 - rw - 20, y - 13, rw + 20, 26, 9); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(left, 76, y);
  ctx.textAlign = 'right';
  ctx.fillText(right, VIEW.width - 76, y);
}

export function draw(ctx, game, nowMs, cheer) {
  drawSky(ctx);
  drawStands(ctx, cheer, nowMs);
  drawPitch(ctx);
  for (const p of game.players) drawPlayer(ctx, p, game.controlled, nowMs);
  drawBall(ctx, game.ball);
  drawScoreboard(ctx, game);

  if (game.phase === 'title') drawTitle(ctx, game);
  if (game.phase === 'kickoff' && game.banner) {
    drawBanner(ctx, game.banner.title, game.banner.sub, '#ffd23d');
  }
  if (game.phase === 'goal' && game.banner) {
    drawBanner(ctx, game.banner.title, game.banner.sub, game.banner.team === 'ember' ? '#ff5a1f' : '#0fb5c9');
  }
  if (game.phase === 'fulltime') {
    const { ember, tide } = game.score;
    const result = ember > tide ? 'EMBER FC WIN THE DERBY' : tide > ember ? 'TIDE FC WIN THE DERBY' : 'A DERBY DRAW UNDER THE LIGHTS';
    drawBanner(ctx, 'FULL TIME', `${ember} – ${tide}   •   ${result}`, '#ffd23d');
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to play again', VIEW.width / 2, VIEW.height / 2 + 92);
  }
  if (game.phase === 'play') drawControlsHint(ctx);
}
