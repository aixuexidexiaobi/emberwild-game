// All drawing: terrain, trees and rocks, camp and creatures, the firelight,
// the night itself, and the HUD. One canvas, no assets.

import { TILE, WORLD_W, WORLD_H, T, VIEW_W, VIEW_H, FIRE_LIGHT_RADIUS } from './config.js';
import { phaseOf, darknessOf } from './daynight.js';
import { tileAt } from './world.js';

const GRASS_A = '#5d8a3c';
const GRASS_B = '#547e37';
const DIRT = '#8a6b46';
const WATER_A = '#3f7fae';
const WATER_B = '#356f9c';

function shadeFor(tx, ty) {
  // Deterministic per-tile variation so the meadow is not flat.
  const h = ((tx * 374761393 + ty * 668265263) ^ 0x5bf03635) >>> 0;
  return h % 3;
}

export function drawWorld(ctx, state) {
  const time = state.time;
  // Terrain.
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const kind = tileAt(state, tx, ty);
      const x = tx * TILE;
      const y = ty * TILE;
      if (kind === T.WATER) {
        ctx.fillStyle = shadeFor(tx, ty) === 0 ? WATER_A : WATER_B;
      } else if (kind === T.DIRT) {
        ctx.fillStyle = DIRT;
      } else {
        ctx.fillStyle = shadeFor(tx, ty) === 0 ? GRASS_A : GRASS_B;
      }
      ctx.fillRect(x, y, TILE, TILE);
      if (kind === T.WATER && shadeFor(tx + 9, ty + 4) === 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(x + 4, y + 8, 12, 2);
      }
      if (kind === T.DIRT && shadeFor(tx + 3, ty + 7) === 2) {
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(x + 5, y + 6, 4, 4);
      }
    }
  }

  // Berry bushes.
  for (const b of state.bushes) {
    ctx.fillStyle = '#2f5d23';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 9, 0, Math.PI * 2);
    ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(b.x - 3, b.y - 2, 2.5, 0, Math.PI * 2);
      ctx.arc(b.x + 3, b.y + 1, 2.5, 0, Math.PI * 2);
      ctx.arc(b.x, b.y - 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Log walls.
  for (const w of state.walls) {
    ctx.fillStyle = '#7a5230';
    ctx.fillRect(w.x - 10, w.y - 8, 20, 16);
    ctx.fillStyle = '#9c6b3f';
    ctx.fillRect(w.x - 10, w.y - 8, 20, 5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(w.x - 10, w.y + 4, 20, 4);
    if (w.hp < 20) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(w.x - 10, w.y - 12, 20 * (w.hp / 20), 3);
    }
  }

  // Campfires.
  for (const f of state.fires) {
    if (f.fuel <= 0) {
      ctx.fillStyle = '#4a4a4a';
      ctx.beginPath();
      ctx.arc(f.x, f.y, 6, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const flicker = 0.85 + 0.15 * Math.sin(state.elapsed * 9 + f.x);
    const glow = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, FIRE_LIGHT_RADIUS * 0.9);
    glow.addColorStop(0, `rgba(255,180,60,${0.5 * flicker})`);
    glow.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(f.x - FIRE_LIGHT_RADIUS, f.y - FIRE_LIGHT_RADIUS, FIRE_LIGHT_RADIUS * 2, FIRE_LIGHT_RADIUS * 2);
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(f.x - 8, f.y + 2, 16, 5);
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 12 * flicker);
    ctx.quadraticCurveTo(f.x + 6, f.y - 2, f.x, f.y + 4);
    ctx.quadraticCurveTo(f.x - 6, f.y - 2, f.x, f.y - 12 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.moveTo(f.x, f.y - 6);
    ctx.quadraticCurveTo(f.x + 3, f.y, f.x, f.y + 3);
    ctx.quadraticCurveTo(f.x - 3, f.y, f.x, f.y - 6);
    ctx.fill();
  }

  // Pines.
  for (const t of state.trees) {
    ctx.fillStyle = '#5d3a1e';
    ctx.fillRect(t.x - 2, t.y + 2, 4, 8);
    ctx.fillStyle = '#2e6b2f';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 14);
    ctx.lineTo(t.x - 9, t.y + 4);
    ctx.lineTo(t.x + 9, t.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a7d33';
    ctx.beginPath();
    ctx.moveTo(t.x, t.y - 10);
    ctx.lineTo(t.x - 6, t.y + 2);
    ctx.lineTo(t.x + 6, t.y + 2);
    ctx.closePath();
    ctx.fill();
    if (t.hp < 3) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('×'.repeat(3 - t.hp), t.x - 6, t.y - 16);
    }
  }

  // Boulders.
  for (const r of state.rocks) {
    ctx.fillStyle = '#8d8d8d';
    ctx.beginPath();
    ctx.arc(r.x, r.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b5b5b5';
    ctx.beginPath();
    ctx.arc(r.x - 2, r.y - 3, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rabbits.
  for (const r of state.rabbits) {
    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ede4';
    ctx.fillRect(r.x - 4, r.y - 11, 2, 6);
    ctx.fillRect(r.x + 2, r.y - 11, 2, 6);
    ctx.fillStyle = '#222';
    ctx.fillRect(r.x + 3, r.y - 2, 2, 2);
  }

  // Wolves.
  for (const w of state.wolves) {
    ctx.fillStyle = '#3d3d4a';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w.x + 8, w.y - 4);
    ctx.lineTo(w.x + 14, w.y - 8);
    ctx.lineTo(w.x + 14, w.y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath();
    ctx.arc(w.x + 6, w.y - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d3d4a';
    ctx.beginPath();
    ctx.moveTo(w.x - 8, w.y - 4);
    ctx.lineTo(w.x - 12, w.y - 10);
    ctx.lineTo(w.x - 5, w.y - 6);
    ctx.closePath();
    ctx.fill();
    if (w.hp < 30) {
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(w.x - 10, w.y - 14, 20 * (w.hp / 30), 3);
    }
  }

  // The player.
  const p = state.player;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, 9, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8821e';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 6, Math.PI, 0);
  ctx.fill();
  if (p.axe) {
    ctx.strokeStyle = '#8d8d8d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + p.face.x * 8, p.y + p.face.y * 8);
    ctx.lineTo(p.x + p.face.x * 16, p.y + p.face.y * 16);
    ctx.stroke();
  }
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(p.x + p.face.x * 3 - 2, p.y + p.face.y * 3 - 1, 1.5, 0, Math.PI * 2);
  ctx.arc(p.x + p.face.x * 3 + 2, p.y + p.face.y * 3 - 1, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

const darkCanvas = document.createElement('canvas');
darkCanvas.width = VIEW_W;
darkCanvas.height = VIEW_H;

export function drawDarkness(ctx, state) {
  const dark = darknessOf(state.time);
  if (dark <= 0.01) return;
  const dctx = darkCanvas.getContext('2d');
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'source-over';
  dctx.fillStyle = `rgba(8,12,40,${0.82 * dark})`;
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'destination-out';
  for (const f of state.fires) {
    if (f.fuel <= 0) continue;
    const g = dctx.createRadialGradient(f.x, f.y, 10, f.x, f.y, FIRE_LIGHT_RADIUS);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(f.x, f.y, FIRE_LIGHT_RADIUS, 0, Math.PI * 2);
    dctx.fill();
  }
  // A little light follows the player so the night stays playable.
  const pg = dctx.createRadialGradient(state.player.x, state.player.y, 6, state.player.x, state.player.y, 70);
  pg.addColorStop(0, 'rgba(0,0,0,0.9)');
  pg.addColorStop(1, 'rgba(0,0,0,0)');
  dctx.fillStyle = pg;
  dctx.beginPath();
  dctx.arc(state.player.x, state.player.y, 70, 0, Math.PI * 2);
  dctx.fill();
  ctx.drawImage(darkCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.5)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
}

export function drawHud(ctx, state) {
  const p = state.player;
  ctx.fillStyle = 'rgba(10,14,10,0.72)';
  ctx.fillRect(0, 0, VIEW_W, 30);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textBaseline = 'middle';
  const phase = phaseOf(state.time);
  ctx.fillText(`Day ${state.day} — ${phase}`, 10, 16);
  bar(ctx, 170, 10, 110, 10, p.hp / 100, '#e5484d');
  ctx.fillStyle = '#fff';
  ctx.font = '11px sans-serif';
  ctx.fillText(`HP ${Math.ceil(p.hp)}`, 286, 16);
  bar(ctx, 350, 10, 110, 10, p.hunger / 100, '#f5a623');
  ctx.fillText(`Food ${Math.ceil(p.hunger)}`, 466, 16);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  const inv = `🪵 ${p.wood}  🪨 ${p.stone}  🫐 ${p.berries}  🍖 ${p.raw}  🍗 ${p.cooked}${p.axe ? '  🪓' : ''}`;
  ctx.fillText(inv, 560, 16);
  ctx.fillText(`Wolves slain: ${state.kills}`, 850, 16);

  ctx.fillStyle = 'rgba(10,14,10,0.6)';
  ctx.fillRect(0, VIEW_H - 24, VIEW_W, 24);
  ctx.fillStyle = '#ddd';
  ctx.font = '11px sans-serif';
  ctx.fillText('WASD move · E gather / fight / cook · F eat · 1 campfire (5 wood) · 2 wall (3 wood) · 3 stone axe (2 wood + 2 stone) · R restart', 10, VIEW_H - 12);

  if (state.message) {
    ctx.fillStyle = 'rgba(10,14,10,0.75)';
    const w = ctx.measureText(state.message).width + 20;
    ctx.fillRect((VIEW_W - w) / 2, 40, w, 24);
    ctx.fillStyle = '#ffe08a';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, VIEW_W / 2, 53);
    ctx.textAlign = 'left';
  }

  if (state.over) {
    ctx.fillStyle = 'rgba(5,8,20,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The valley claims another wanderer', VIEW_W / 2, VIEW_H / 2 - 50);
    ctx.font = '18px sans-serif';
    ctx.fillText(`You survived ${state.nightsSurvived} night${state.nightsSurvived === 1 ? '' : 's'} and slew ${state.kills} ${state.kills === 1 ? 'wolf' : 'wolves'}.`, VIEW_W / 2, VIEW_H / 2 - 8);
    ctx.fillText(`Gathered: ${state.gathered.wood} wood, ${state.gathered.stone} stone, ${state.gathered.berries} berries, ${state.gathered.meat} rabbits.`, VIEW_W / 2, VIEW_H / 2 + 22);
    ctx.fillStyle = '#ffe08a';
    ctx.fillText('Press R to try again', VIEW_W / 2, VIEW_H / 2 + 62);
    ctx.textAlign = 'left';
  }
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(5,10,5,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERWILD', VIEW_W / 2, 240);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('Gather by day. Build by dusk. Survive the wolves by night.', VIEW_W / 2, 280);
  ctx.fillStyle = '#eee';
  ctx.font = '15px sans-serif';
  ctx.fillText('WASD to move · E to gather, fight and cook · F to eat', VIEW_W / 2, 330);
  ctx.fillText('1 campfire · 2 log wall · 3 stone axe', VIEW_W / 2, 356);
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('Press ENTER to begin', VIEW_W / 2, 410);
  ctx.textAlign = 'left';
}
