// Everything the eye sees: the world, the camp, the creatures, the light, the
// HUD, the minimap and the four screens. No rules live here, only drawing.
import { BUILDING_NAMES, BUILDING_RADIUS, COLORS, DAYS_TO_WIN, NODE_RADIUS, VIEW, WORLD } from './config.js';
import { daylightFactor, dialPosition, isNight, timeLabel } from './daynight.js';
import { BUILD_ORDER, recipeText } from './craft.js';
import { HOTBAR_SLOTS, SLOT_NAMES, totalItems, ITEM_CAP } from './inventory.js';
import { WEATHER_NAMES } from './weather.js';
import { dist } from './fx.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

let lightCanvas = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.01) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

function drawGround(ctx, state, cam) {
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(cam.x, cam.y, VIEW.width, VIEW.height);
  for (const patch of state.groundPatches) {
    if (patch.x < cam.x - 100 || patch.x > cam.x + VIEW.width + 100) continue;
    if (patch.y < cam.y - 100 || patch.y > cam.y + VIEW.height + 100) continue;
    ctx.fillStyle = patch.light ? COLORS.grassLight : COLORS.grassDark;
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Worn dirt around the home camp.
  ctx.fillStyle = COLORS.dirt;
  ctx.beginPath();
  ctx.ellipse(1920, 1080, 260, 190, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.dirtDark;
  ctx.beginPath();
  ctx.ellipse(1920, 1080, 200, 140, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, n, t) {
  const sway = Math.sin(t * 1.3 + n.x * 0.01) * 2;
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(n.x - 7, n.y - 6, 14, 34);
  ctx.fillStyle = COLORS.leaf;
  ctx.beginPath();
  ctx.arc(n.x + sway, n.y - 26, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.leafLight;
  ctx.beginPath();
  ctx.arc(n.x - 10 + sway, n.y - 40, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(n.x + 12 + sway, n.y - 38, 17, 0, Math.PI * 2);
  ctx.fill();
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawRock(ctx, n) {
  ctx.fillStyle = COLORS.stoneDark;
  ctx.beginPath();
  ctx.moveTo(n.x - 26, n.y + 14);
  ctx.lineTo(n.x - 14, n.y - 18);
  ctx.lineTo(n.x + 12, n.y - 22);
  ctx.lineTo(n.x + 26, n.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.stone;
  ctx.beginPath();
  ctx.moveTo(n.x - 18, n.y + 10);
  ctx.lineTo(n.x - 10, n.y - 12);
  ctx.lineTo(n.x + 10, n.y - 14);
  ctx.lineTo(n.x + 18, n.y + 8);
  ctx.closePath();
  ctx.fill();
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawBush(ctx, n) {
  ctx.fillStyle = COLORS.leaf;
  for (const [dx, dy, r] of [[-14, 4, 14], [0, -6, 16], [14, 4, 13]]) {
    ctx.beginPath();
    ctx.arc(n.x + dx, n.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = COLORS.berryRed;
  for (const [dx, dy] of [[-10, -4], [2, -12], [12, 0], [-2, 6]]) {
    ctx.beginPath();
    ctx.arc(n.x + dx, n.y + dy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (n.hp < n.maxHp) drawNodeHp(ctx, n);
}

function drawShroom(ctx, n) {
  ctx.fillStyle = '#e8e0d0';
  ctx.fillRect(n.x - 3, n.y - 2, 6, 12);
  ctx.fillStyle = '#d43d4f';
  ctx.beginPath();
  ctx.arc(n.x, n.y - 4, 11, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(n.x - 4, n.y - 8, 2, 0, Math.PI * 2);
  ctx.arc(n.x + 4, n.y - 10, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawNodeHp(ctx, n) {
  const w = 44;
  const frac = Math.max(0, n.hp / n.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(n.x - w / 2, n.y - 58, w, 6);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(n.x - w / 2, n.y - 58, w * frac, 6);
}

function drawCampfire(ctx, b, t) {
  ctx.fillStyle = COLORS.stoneDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 24, b.y + Math.sin(a) * 16, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3a1e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(b.x - 14, b.y + 6);
  ctx.lineTo(b.x + 14, b.y - 4);
  ctx.moveTo(b.x - 14, b.y - 4);
  ctx.lineTo(b.x + 14, b.y + 6);
  ctx.stroke();
  if (b.lit) {
    const flick = Math.sin(t * 9 + b.x) * 3 + Math.sin(t * 23) * 2;
    ctx.fillStyle = COLORS.flame;
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 2);
    ctx.quadraticCurveTo(b.x - 8, b.y - 26 - flick, b.x, b.y - 34 - flick);
    ctx.quadraticCurveTo(b.x + 8, b.y - 26 - flick, b.x + 12, b.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.flameCore;
    ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y + 2);
    ctx.quadraticCurveTo(b.x - 4, b.y - 16 - flick, b.x, b.y - 20 - flick);
    ctx.quadraticCurveTo(b.x + 4, b.y - 16 - flick, b.x + 6, b.y + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWall(ctx, b) {
  ctx.fillStyle = COLORS.woodDark;
  roundRect(ctx, b.x - 34, b.y - 26, 68, 52, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.wood;
  for (const dy of [-18, 0, 18]) {
    roundRect(ctx, b.x - 30, b.y + dy - 7, 60, 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath();
  ctx.arc(b.x - 28, b.y - 11, 2.5, 0, Math.PI * 2);
  ctx.arc(b.x + 28, b.y - 11, 2.5, 0, Math.PI * 2);
  ctx.arc(b.x - 28, b.y + 11, 2.5, 0, Math.PI * 2);
  ctx.arc(b.x + 28, b.y + 11, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpikes(ctx, b) {
  ctx.fillStyle = '#5a3a1e';
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 28, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d8b98a';
  for (const dx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.moveTo(b.x + dx - 7, b.y + 8);
    ctx.lineTo(b.x + dx, b.y - 22);
    ctx.lineTo(b.x + dx + 7, b.y + 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTent(ctx, b) {
  ctx.fillStyle = '#8a6c42';
  ctx.beginPath();
  ctx.moveTo(b.x - 42, b.y + 24);
  ctx.lineTo(b.x, b.y - 38);
  ctx.lineTo(b.x + 42, b.y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c98f4e';
  ctx.beginPath();
  ctx.moveTo(b.x - 34, b.y + 24);
  ctx.lineTo(b.x, b.y - 30);
  ctx.lineTo(b.x + 34, b.y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2a1a10';
  ctx.beginPath();
  ctx.moveTo(b.x - 12, b.y + 24);
  ctx.lineTo(b.x, b.y - 6);
  ctx.lineTo(b.x + 12, b.y + 24);
  ctx.closePath();
  ctx.fill();
}

function drawWorkbench(ctx, b) {
  ctx.fillStyle = COLORS.woodDark;
  ctx.fillRect(b.x - 26, b.y - 8, 52, 10);
  ctx.fillRect(b.x - 22, b.y + 2, 6, 20);
  ctx.fillRect(b.x + 16, b.y + 2, 6, 20);
  ctx.fillStyle = COLORS.stone;
  ctx.fillRect(b.x - 14, b.y - 16, 12, 8);
  ctx.fillStyle = '#d8b98a';
  ctx.fillRect(b.x + 6, b.y - 16, 14, 5);
}

function drawTorchBuilding(ctx, b, t) {
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(b.x - 3, b.y - 6, 6, 30);
  const flick = Math.sin(t * 11 + b.y) * 2;
  ctx.fillStyle = COLORS.flame;
  ctx.beginPath();
  ctx.arc(b.x, b.y - 12 - flick * 0.4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.flameCore;
  ctx.beginPath();
  ctx.arc(b.x, b.y - 12, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawDrop(ctx, d, t) {
  const bob = Math.sin(t * 3 + d.x) * 2;
  const colors = { wood: '#8a5a33', stone: '#9aa0a8', berry: '#d43d4f', mushroom: '#d43d4f', meat: '#c96a5a', cooked: '#e8912d', pelt: '#b09a7a', torch: '#ff9a2d' };
  ctx.fillStyle = colors[d.kind] || '#fff';
  ctx.beginPath();
  ctx.arc(d.x, d.y + bob, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`×${d.amount}`, d.x, d.y + bob - 12);
}

function drawWolf(ctx, c, t) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wolf;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, tail.
  ctx.beginPath();
  ctx.arc(20, -4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.wolfDark;
  ctx.beginPath();
  ctx.moveTo(14, -12);
  ctx.lineTo(18, -22);
  ctx.lineTo(22, -12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = COLORS.wolfDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.quadraticCurveTo(-32, -8, -30, -16);
  ctx.stroke();
  // Legs, mid-stride.
  const stride = Math.sin(t * 10 + c.x * 0.05) * 5;
  ctx.strokeStyle = COLORS.wolfDark;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(-12 + stride, 16);
  ctx.moveTo(12, 8);
  ctx.lineTo(12 - stride, 16);
  ctx.stroke();
  // Eyes: they glow at night.
  ctx.fillStyle = '#ffe14d';
  ctx.beginPath();
  ctx.arc(23, -7, 2.4, 0, Math.PI * 2);
  ctx.arc(27, -5, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (c.hp < c.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(c.x - 20, c.y - 32, 40, 5);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(c.x - 20, c.y - 32, 40 * Math.max(0, c.hp / c.maxHp), 5);
  }
}

function drawBoar(ctx, c, t) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.boar;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(26, -2, 11, 0, Math.PI * 2);
  ctx.fill();
  // Bristles.
  ctx.strokeStyle = COLORS.boarDark;
  ctx.lineWidth = 3;
  for (const dx of [-14, -6, 2]) {
    ctx.beginPath();
    ctx.moveTo(dx, -12);
    ctx.lineTo(dx + 3, -20);
    ctx.stroke();
  }
  // Tusks.
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.quadraticCurveTo(38, 0, 36, -6);
  ctx.stroke();
  // Legs.
  const stride = Math.sin(t * 8 + c.y * 0.05) * 4;
  ctx.strokeStyle = COLORS.boarDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.lineTo(-16 + stride, 18);
  ctx.moveTo(16, 10);
  ctx.lineTo(16 - stride, 18);
  ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(29, -5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (c.hp < c.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(c.x - 22, c.y - 34, 44, 5);
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(c.x - 22, c.y - 34, 44 * Math.max(0, c.hp / c.maxHp), 5);
  }
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  const swingFrac = p.swing > 0 ? 1 - p.swing / 0.42 : 0;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#3a2a1e';
  ctx.lineWidth = 6;
  const step = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
  ctx.beginPath();
  ctx.moveTo(-5, 4);
  ctx.lineTo(-5 + step, 16);
  ctx.moveTo(5, 4);
  ctx.lineTo(5 - step, 16);
  ctx.stroke();
  // Cloak body.
  ctx.fillStyle = p.hurtFlash > 0 ? '#ff8a8a' : COLORS.playerCloak;
  ctx.beginPath();
  ctx.moveTo(-13, 16);
  ctx.quadraticCurveTo(-15, -8, -8, -12);
  ctx.lineTo(8, -12);
  ctx.quadraticCurveTo(15, -8, 13, 16);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#5a3a1e';
  ctx.fillRect(-13, 2, 26, 4);
  // Head + hair.
  ctx.fillStyle = COLORS.playerSkin;
  ctx.beginPath();
  ctx.arc(0, -20 + bob * 0.4, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.playerHair;
  ctx.beginPath();
  ctx.arc(0, -22 + bob * 0.4, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-11, -22 + bob * 0.4, 4, 12);
  ctx.fillRect(7, -22 + bob * 0.4, 4, 12);
  // Axe arm: raised and sweeping while the swing is live.
  const aim = Math.atan2(p.swingY - p.y, p.swingX - p.x);
  const armAngle = p.swing > 0 ? aim - 1.1 + swingFrac * 1.6 : aim * 0.3 - 0.4;
  const hx = Math.cos(armAngle) * 22;
  const hy = Math.sin(armAngle) * 22 - 4;
  ctx.strokeStyle = COLORS.playerSkin;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(6, -4);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.strokeStyle = '#6e4525';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(armAngle) * 16, hy + Math.sin(armAngle) * 16);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(armAngle) * 20, hy + Math.sin(armAngle) * 20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam) {
  const daylight = daylightFactor(state.time);
  const darkness = (1 - daylight) * 0.82;
  if (darkness < 0.03) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW.width;
    lightCanvas.height = VIEW.height;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(8, 12, 38, ${darkness})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  const lights = [];
  const flick = (x) => 1 + Math.sin(state.elapsed * 9 + x) * 0.06;
  lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 250 * flick(1) });
  if ((state.inventory.torch || 0) > 0) {
    lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: 330 * flick(2) });
  }
  for (const b of state.buildings) {
    if (b.kind === 'campfire' && b.lit) lights.push({ x: b.x - cam.x, y: b.y - cam.y, r: 330 * flick(b.x) });
    if (b.kind === 'torch' && b.lit) lights.push({ x: b.x - cam.x, y: b.y - cam.y, r: 190 * flick(b.y) });
  }
  for (const l of lights) {
    const g = lc.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.75)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    lc.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawWeatherOverlay(ctx, state) {
  if (state.weather.kind === 'rain' && state.weather.drops) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of state.weather.drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 6, d.y + d.len);
    }
    ctx.stroke();
  }
  if (state.weather.kind === 'fog') {
    ctx.fillStyle = 'rgba(200, 210, 220, 0.14)';
    for (let i = 0; i < 5; i += 1) {
      const x = ((i * 397 + state.elapsed * 12) % 1500) - 110;
      ctx.beginPath();
      ctx.ellipse(x, 120 + i * 130, 260, 60, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBuildGhost(ctx, state, cam, mouse) {
  if (!state.buildMenu) return;
  const wx = mouse.x + cam.x;
  const wy = mouse.y + cam.y;
  const kind = state.buildSelected;
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(wx, wy, BUILDING_RADIUS[kind] || 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${BUILDING_NAMES[kind]} · ${recipeText(kind)}`, wx, wy - 44);
}

/** Red edge arrows toward wolves that are off screen: danger before it arrives. */
function drawDangerArrows(ctx, state, cam) {
  for (const c of state.creatures) {
    if (c.kind !== 'wolf') continue;
    const sx = c.x - cam.x;
    const sy = c.y - cam.y;
    if (sx > -20 && sx < VIEW.width + 20 && sy > -20 && sy < VIEW.height + 20) continue;
    const cx = Math.max(30, Math.min(VIEW.width - 30, sx));
    const cy = Math.max(30, Math.min(VIEW.height - 30, sy));
    const a = Math.atan2(sy - cy, sx - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.fillStyle = '#ff4444';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawDial(ctx, state) {
  const cx = 640;
  const cy = 44;
  ctx.strokeStyle = 'rgba(255,233,196,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 30, Math.PI, 0);
  ctx.stroke();
  const pos = dialPosition(state.time);
  const a = Math.PI + pos * Math.PI;
  const x = cx + Math.cos(a) * 30;
  const y = cy + Math.sin(a) * 30;
  if (isNight(state.time)) {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(8,12,38,0.7)';
    ctx.beginPath();
    ctx.arc(x + 4, y - 2, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const ra = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ra) * 13, y + Math.sin(ra) * 13);
      ctx.lineTo(x + Math.cos(ra) * 17, y + Math.sin(ra) * 17);
      ctx.stroke();
    }
  }
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`第 ${state.day} 天 · ${timeLabel(state.time)}`, cx, cy + 52);
}

function drawHUD(ctx, state) {
  const p = state.player;
  panel(ctx, 14, 12, 308, 92);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('生命', 26, 36);
  bar(ctx, 76, 24, 230, 14, p.hp / p.maxHp, COLORS.hp, COLORS.hpBack);
  ctx.fillText('饥饿', 26, 62);
  bar(ctx, 76, 50, 230, 14, p.hunger / p.maxHunger, COLORS.hunger, COLORS.hungerBack);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px sans-serif';
  ctx.fillText(`天气 ${WEATHER_NAMES[state.weather.kind]}  ·  斧头 Lv${p.axeLevel}  ·  皮甲 Lv${p.armor}`, 26, 88);
  drawDial(ctx, state);
  // Resource counts. (drawDial above leaves textAlign centred; reset it.)
  panel(ctx, 14, 112, 308, 34);
  ctx.fillStyle = COLORS.text;
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  const inv = state.inventory;
  ctx.fillText(`木材 ${inv.wood}   石料 ${inv.stone}   浆果 ${inv.berry}   皮毛 ${inv.pelt}   背包 ${totalItems(inv)}/${ITEM_CAP}`, 26, 134);
  drawMinimap(ctx, state);
  drawHotbar(ctx, state);
  if (state.elapsed < state.messageUntil) {
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, 640, 150);
  }
  if (isNight(state.time)) {
    ctx.fillStyle = '#ff9a9a';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('夜晚：狼群出没，待在火光附近', 640, 178);
  }
}

function drawMinimap(ctx, state) {
  const mx = 1096;
  const my = 12;
  const mw = 170;
  const mh = 116;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = '#2f6f2f';
  ctx.fillRect(mx + 4, my + 4, mw - 8, mh - 8);
  ctx.fillStyle = '#ff9a2d';
  ctx.beginPath();
  ctx.arc(mx + 4 + 1920 * sx, my + 4 + 1080 * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const n of state.nodes) {
    ctx.fillStyle = n.kind === 'tree' ? '#3f7a33' : n.kind === 'rock' ? '#9aa0a8' : '#d43d4f';
    ctx.fillRect(mx + 4 + n.x * sx - 1, my + 4 + n.y * sy - 1, 2, 2);
  }
  for (const c of state.creatures) {
    ctx.fillStyle = c.kind === 'wolf' ? '#ff4444' : '#c96a5a';
    ctx.beginPath();
    ctx.arc(mx + 4 + c.x * sx, my + 4 + c.y * sy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(mx + 4 + state.player.x * sx, my + 4 + state.player.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Camera frame.
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + 4 + state.camera.x * sx, my + 4 + state.camera.y * sy, VIEW.width * sx, VIEW.height * sy);
}

function drawHotbar(ctx, state) {
  const slot = 54;
  const gap = 6;
  const total = HOTBAR_SLOTS.length * slot + (HOTBAR_SLOTS.length - 1) * gap;
  const x0 = (VIEW.width - total) / 2;
  const y0 = VIEW.height - slot - 12;
  ctx.font = '12px sans-serif';
  for (let i = 0; i < HOTBAR_SLOTS.length; i += 1) {
    const x = x0 + i * (slot + gap);
    const key = HOTBAR_SLOTS[i];
    const selected = state.selectedSlot === i;
    ctx.fillStyle = selected ? 'rgba(216, 185, 138, 0.95)' : COLORS.panel;
    roundRect(ctx, x, y0, slot, slot, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#ffd94d' : COLORS.panelBorder;
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = selected ? '#2b1c10' : COLORS.text;
    ctx.textAlign = 'center';
    ctx.fillText(SLOT_NAMES[key], x + slot / 2, y0 + 20);
    const count = key === 'axe' ? `Lv${state.player.axeLevel}` : `${state.inventory[key] || 0}`;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(count, x + slot / 2, y0 + 42);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`${i + 1}`, x + 10, y0 + 14);
  }
}

function drawBuildMenu(ctx, state) {
  if (!state.buildMenu) return;
  const w = 300;
  const h = 34 + BUILD_ORDER.length * 34;
  const x = VIEW.width - w - 14;
  const y = 150;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('建造（B 关闭，点击放置）', x + 14, y + 24);
  ctx.font = '13px sans-serif';
  for (let i = 0; i < BUILD_ORDER.length; i += 1) {
    const kind = BUILD_ORDER[i];
    const by = y + 34 + i * 34;
    ctx.fillStyle = state.buildSelected === kind ? '#ffd94d' : COLORS.text;
    ctx.fillText(`${i + 1} ${BUILDING_NAMES[kind]}`, x + 14, by + 16);
    ctx.fillStyle = COLORS.textDim;
    ctx.textAlign = 'right';
    ctx.fillText(recipeText(kind), x + w - 14, by + 16);
    ctx.textAlign = 'left';
  }
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '12px sans-serif';
  ctx.fillText('工作台旁按 U 升燧石斧 / 按 I 升皮甲', x + 14, y + h - 10);
}

function drawInventoryOverlay(ctx, state) {
  if (!state.inventoryOpen) return;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 440, 180, 400, 300);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('背包（Tab 关闭）', 464, 214);
  ctx.font = '14px sans-serif';
  const items = [
    ['wood', '木材'], ['stone', '石料'], ['berry', '浆果'], ['mushroom', '蘑菇'],
    ['meat', '生肉'], ['cooked', '烤肉'], ['pelt', '皮毛'], ['torch', '火把'],
  ];
  items.forEach(([key, name], i) => {
    const ix = 464 + (i % 2) * 190;
    const iy = 244 + Math.floor(i / 2) * 44;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`${name}`, ix, iy);
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`× ${state.inventory[key] || 0}`, ix + 70, iy);
  });
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '13px sans-serif';
  ctx.fillText(`总计 ${totalItems(state.inventory)} / ${ITEM_CAP}，满了就采不动`, 464, 440);
  ctx.fillText('F 吃选中的食物 · E 在篝火旁烤肉 / 在帐篷旁睡觉', 464, 464);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8, 12, 30, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('EMBERWILD', 640, 220);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('余 烬 荒 野', 640, 272);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#e8d9b8';
  ctx.fillText('白天采集、夜晚守营 —— 活过 5 天', 640, 312);
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD 移动 · 鼠标点击 砍树 / 攻击 · E 互动（烤肉 / 睡觉）· F 吃东西', 640, 352);
  ctx.fillText('B 建造 · Tab 背包 · 数字键 切换快捷栏 · P 暂停', 640, 378);
  ctx.fillStyle = '#d8b98a';
  roundRect(ctx, 520, 410, 240, 58, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2b1c10';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('点 击 开 始', 640, 447);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('已暂停', 640, 330);
  ctx.font = '16px sans-serif';
  ctx.fillText('按 P 继续 · 按 R 重新开始', 640, 372);
}

function drawEndPanel(ctx, state, won) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 390, 170, 500, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd94d' : '#ff6b6b';
  ctx.font = 'bold 38px Georgia, serif';
  ctx.fillText(won ? '活下来了！' : '你倒下了', 640, 232);
  ctx.fillStyle = COLORS.text;
  ctx.font = '16px sans-serif';
  ctx.fillText(won ? '第五天黎明，余烬荒野属于你。' : state.overReason, 640, 268);
  const rows = [
    `活过天数：${won ? DAYS_TO_WIN : state.day - 1} 天`,
    `采集：${state.stats.gathered} 件`,
    `建造：${state.stats.built} 座`,
    `击杀：${state.stats.kills} 只`,
    `吃掉：${state.stats.eaten} 份食物`,
  ];
  rows.forEach((row, i) => {
    ctx.fillText(row, 640, 306 + i * 30);
  });
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`总分 ${state.score}`, 640, 478);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = '15px sans-serif';
  ctx.fillText('按 R 再来一局', 640, 508);
}

/** Draw one frame for the given state. `mouse` is the canvas-space pointer. */
export function renderFrame(ctx, state, mouse) {
  const cam = state.camera;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
  ctx.save();
  ctx.translate(-cam.x + shakeX, -cam.y + shakeY);
  drawGround(ctx, state, cam);
  for (const n of state.nodes) {
    if (n.kind === 'tree') drawTree(ctx, n, state.elapsed);
    else if (n.kind === 'rock') drawRock(ctx, n);
    else if (n.kind === 'bush') drawBush(ctx, n);
    else drawShroom(ctx, n);
  }
  for (const b of state.buildings) {
    if (b.kind === 'campfire') drawCampfire(ctx, b, state.elapsed);
    else if (b.kind === 'wall') drawWall(ctx, b);
    else if (b.kind === 'spikes') drawSpikes(ctx, b);
    else if (b.kind === 'tent') drawTent(ctx, b);
    else if (b.kind === 'workbench') drawWorkbench(ctx, b);
    else drawTorchBuilding(ctx, b, state.elapsed);
  }
  for (const d of state.drops) drawDrop(ctx, d, state.elapsed);
  for (const c of state.creatures) {
    if (c.kind === 'wolf') drawWolf(ctx, c, state.elapsed);
    else drawBoar(ctx, c, state.elapsed);
  }
  drawPlayer(ctx, state, state.elapsed);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  // Screen-space layers.
  drawLighting(ctx, state, cam);
  drawWeatherOverlay(ctx, state);
  drawDangerArrows(ctx, state, cam);
  drawBuildGhost(ctx, state, cam, mouse);
  if (state.screen === SCREEN_TITLE) {
    drawHUD(ctx, state);
    drawTitle(ctx, state);
  } else if (state.screen === SCREEN_PAUSE) {
    drawHUD(ctx, state);
    drawPause(ctx);
  } else if (state.screen === SCREEN_OVER) {
    drawHUD(ctx, state);
    drawEndPanel(ctx, state, false);
  } else if (state.screen === SCREEN_WIN) {
    drawHUD(ctx, state);
    drawEndPanel(ctx, state, true);
  } else {
    drawHUD(ctx, state);
    drawBuildMenu(ctx, state);
    drawInventoryOverlay(ctx, state);
  }
}
