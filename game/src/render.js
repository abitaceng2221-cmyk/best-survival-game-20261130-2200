// All drawing for Emberwood: the world, its creatures, the firelight at night,
// and the HUD — health, hunger, the day clock, the hotbar and the toasts.
import { clamp, lerp } from './random.js';
import { WORLD_W, WORLD_H, darkness, isNight, clockLabel } from './world.js';
import { SLOTS } from './player.js';
import { slotAffordable } from './crafting.js';

const VIEW_W = 1280;
const VIEW_H = 720;

// Sky colours from dawn to deep night.
function skyColors(dark) {
  const day = ['#8ec9ee', '#bfe3f5'];
  const dusk = ['#f2a35e', '#7d6a9e'];
  const night = ['#0b1030', '#1a2340'];
  if (dark < 0.35) return [mix(day[0], dusk[0], dark / 0.35), mix(day[1], dusk[1], dark / 0.35)];
  return [mix(dusk[0], night[0], (dark - 0.35) / 0.65), mix(dusk[1], night[1], (dark - 0.35) / 0.65)];
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(lerp(v, pb[i], t)).toString(16).padStart(2, '0')).join('');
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

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW_W; light.height = VIEW_H;
  const lctx = light.getContext('2d');
  return { ctx, light, lctx };
}

function drawSky(r, state, cam) {
  const { ctx } = r;
  const dark = darkness(state.time);
  const [top, bottom] = skyColors(dark);
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stars at night.
  if (dark > 0.4) {
    ctx.fillStyle = `rgba(255,255,255,${(dark - 0.4) * 1.2})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 137.5 + cam.x * 0.2) % VIEW_W;
      const sy = (i * 89.3) % 300;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  // Sun by day, moon by night, arcing across the sky.
  const t = state.time;
  const arcX = lerp(-60, VIEW_W + 60, t);
  const arcY = 150 - Math.sin(t * Math.PI) * 110;
  if (!isNight(t)) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(arcX, arcY, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.25)';
    ctx.beginPath(); ctx.arc(arcX, arcY, 52, 0, Math.PI * 2); ctx.fill();
  } else {
    const mx = lerp(-60, VIEW_W + 60, (t - 0.55) / 0.42);
    const my = 120 - Math.sin(((t - 0.55) / 0.42) * Math.PI) * 70;
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8d3b8';
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 7, my + 8, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawGround(r, state, cam) {
  const { ctx } = r;
  const dark = darkness(state.time);
  // Grass base, darker as night falls.
  ctx.fillStyle = dark > 0.5 ? '#2c4a26' : '#5d8a43';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Mown patches for texture.
  ctx.fillStyle = dark > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 60; i++) {
    const px = ((i * 251.3) % WORLD_W) - cam.x;
    const py = ((i * 173.7) % WORLD_H) - cam.y;
    ctx.beginPath(); ctx.ellipse(px, py, 60 + (i % 5) * 14, 34 + (i % 3) * 10, 0, 0, Math.PI * 2); ctx.fill();
  }
  const w = state.world;
  // Pond.
  ctx.fillStyle = dark > 0.5 ? '#1d3a5c' : '#4d8fc4';
  ctx.beginPath(); ctx.ellipse(w.pond.x - cam.x, w.pond.y - cam.y, w.pond.rx, w.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(w.pond.x - cam.x, w.pond.y - cam.y, w.pond.rx - 12, w.pond.ry - 9, 0, 0.2, 1.4); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(w.pond.x - cam.x, w.pond.y - cam.y, w.pond.rx - 50, w.pond.ry - 30, 0, 2.6, 3.8); ctx.stroke();
  // Grass tufts and flowers.
  for (const g of w.grass) {
    const sx = g.x - cam.x, sy = g.y - cam.y;
    if (sx < -20 || sx > VIEW_W + 20 || sy < -20 || sy > VIEW_H + 20) continue;
    ctx.strokeStyle = dark > 0.5 ? '#3d6b31' : '#4c7a35';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx + g.lean * 6, sy - g.h);
    ctx.moveTo(sx + 4, sy); ctx.lineTo(sx + 4 + g.lean * 6, sy - g.h * 0.8);
    ctx.moveTo(sx - 4, sy); ctx.lineTo(sx - 4 + g.lean * 6, sy - g.h * 0.7);
    ctx.stroke();
    if (g.fibre) { ctx.fillStyle = '#e8d44d'; ctx.fillRect(sx - 2, sy - g.h - 4, 4, 4); }
  }
  for (const f of w.flowers) {
    const sx = f.x - cam.x, sy = f.y - cam.y;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const m of w.mushrooms) {
    if (m.taken) continue;
    const sx = m.x - cam.x, sy = m.y - cam.y;
    if (sx < -10 || sx > VIEW_W + 10 || sy < -10 || sy > VIEW_H + 10) continue;
    ctx.fillStyle = '#e8e0c8'; ctx.fillRect(sx - 2, sy - 6, 4, 7);
    ctx.fillStyle = '#d45a4a';
    ctx.beginPath(); ctx.arc(sx, sy - 6, 7, Math.PI, 0); ctx.fill();
  }
  // Stumps where trees fell.
  for (const s of w.stumps) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath(); ctx.ellipse(sx, sy, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.ellipse(sx, sy, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawTree(r, t, cam, time) {
  const { ctx } = r;
  const sx = t.x - cam.x, sy = t.y - cam.y;
  if (sx < -90 || sx > VIEW_W + 90 || sy < -140 || sy > VIEW_H + 90) return;
  const sway = Math.sin(time * 1.4 + t.sway) * 2;
  const s = t.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 4, 26 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(sx - 5 * s, sy - 26 * s, 10 * s, 28 * s);
  if (t.kind === 'pine') {
    ctx.fillStyle = '#2f6b2e';
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s;
      const y = sy - (18 + i * 26) * s;
      ctx.beginPath();
      ctx.moveTo(sx + sway * (i + 1) * 0.3 - w, y);
      ctx.lineTo(sx + sway * (i + 1) * 0.3, y - 34 * s);
      ctx.lineTo(sx + sway * (i + 1) * 0.3 + w, y);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3f8a3a';
    ctx.beginPath();
    ctx.moveTo(sx + sway - 30 * s, sy - 44 * s);
    ctx.lineTo(sx + sway, sy - 78 * s);
    ctx.lineTo(sx + sway + 30 * s, sy - 44 * s);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = '#4a7d33';
    ctx.beginPath(); ctx.arc(sx + sway - 18 * s, sy - 52 * s, 24 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + sway + 18 * s, sy - 52 * s, 24 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + sway, sy - 72 * s, 28 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5d9a40';
    ctx.beginPath(); ctx.arc(sx + sway - 8 * s, sy - 66 * s, 16 * s, 0, Math.PI * 2); ctx.fill();
  }
  // Chopped trees shrink with each hit.
  if (t.hp < 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('×'.repeat(3 - t.hp), sx - 8, sy - 84 * s);
  }
}

function drawRock(r, rock, cam) {
  const { ctx } = r;
  const sx = rock.x - cam.x, sy = rock.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 24 * rock.size, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(sx - 22 * rock.size, sy + 4);
  ctx.lineTo(sx - 14 * rock.size, sy - 18 * rock.size);
  ctx.lineTo(sx + 6 * rock.size, sy - 22 * rock.size);
  ctx.lineTo(sx + 22 * rock.size, sy - 4);
  ctx.lineTo(sx + 16 * rock.size, sy + 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b5b5bc';
  ctx.beginPath();
  ctx.moveTo(sx - 12 * rock.size, sy - 16 * rock.size);
  ctx.lineTo(sx + 4 * rock.size, sy - 20 * rock.size);
  ctx.lineTo(sx + 10 * rock.size, sy - 8);
  ctx.lineTo(sx - 6 * rock.size, sy - 4);
  ctx.closePath(); ctx.fill();
  if (rock.hp < 3) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('×'.repeat(3 - rock.hp), sx - 8, sy - 26 * rock.size);
  }
}

function drawBush(r, b, cam) {
  const { ctx } = r;
  const sx = b.x - cam.x, sy = b.y - cam.y;
  if (sx < -60 || sx > VIEW_W + 60 || sy < -60 || sy > VIEW_H + 60) return;
  ctx.fillStyle = '#3a6b2f';
  ctx.beginPath(); ctx.arc(sx - 12, sy - 8, 16 * b.size, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + 12, sy - 8, 16 * b.size, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy - 18, 18 * b.size, 0, Math.PI * 2); ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e5484d';
    for (let i = 0; i < b.berries; i++) {
      const bx = sx - 14 + i * 12, by = sy - 16 + (i % 2) * 8;
      ctx.beginPath(); ctx.arc(bx, by, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a8a';
      ctx.beginPath(); ctx.arc(bx - 1, by - 1, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e5484d';
    }
  }
}

function drawStructure(r, s, cam, time) {
  const { ctx } = r;
  const sx = s.x - cam.x, sy = s.y - cam.y;
  if (sx < -160 || sx > VIEW_W + 160 || sy < -160 || sy > VIEW_H + 160) return;
  if (s.type === 'campfire') {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 8, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a7a80';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(sx + Math.cos(a) * 20, sy + Math.sin(a) * 7, 9, 6, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy - 4); ctx.lineTo(sx + 18, sy + 4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 18, sy - 4); ctx.lineTo(sx - 18, sy + 4); ctx.stroke();
    // Flame, flickering with time.
    const f = 1 + Math.sin(time * 9) * 0.12 + Math.sin(time * 23) * 0.07;
    const glow = ctx.createRadialGradient(sx, sy - 10, 4, sx, sy - 10, 70 * f);
    glow.addColorStop(0, 'rgba(255,190,80,0.55)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 10, 70 * f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(sx - 12 * f, sy);
    ctx.quadraticCurveTo(sx - 14 * f, sy - 26 * f, sx, sy - 34 * f);
    ctx.quadraticCurveTo(sx + 14 * f, sy - 26 * f, sx + 12 * f, sy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(sx - 6 * f, sy);
    ctx.quadraticCurveTo(sx - 7 * f, sy - 14 * f, sx, sy - 20 * f);
    ctx.quadraticCurveTo(sx + 7 * f, sy - 14 * f, sx + 6 * f, sy);
    ctx.closePath(); ctx.fill();
  } else if (s.type === 'torch') {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx, sy - 22); ctx.stroke();
    const f = 1 + Math.sin(time * 11 + s.x) * 0.15;
    const glow = ctx.createRadialGradient(sx, sy - 26, 2, sx, sy - 26, 46 * f);
    glow.addColorStop(0, 'rgba(255,190,80,0.5)');
    glow.addColorStop(1, 'rgba(255,120,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - 26, 46 * f, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath(); ctx.ellipse(sx, sy - 26, 6 * f, 10 * f, 0, 0, Math.PI * 2); ctx.fill();
  } else if (s.type === 'wall') {
    ctx.fillStyle = '#7a5a34';
    roundRect(ctx, sx - 34, sy - 34, 68, 34, 4);
    ctx.fill();
    ctx.fillStyle = '#9a7444';
    for (let i = 0; i < 3; i++) ctx.fillRect(sx - 30 + i * 22, sy - 30, 16, 26);
    ctx.strokeStyle = '#5d4423';
    ctx.lineWidth = 2;
    roundRect(ctx, sx - 34, sy - 34, 68, 34, 4);
    ctx.stroke();
  } else if (s.type === 'shelter') {
    // A lean-to roof over the campfire, on two posts.
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 34, 70, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(sx - 58, sy - 26, 7, 60);
    ctx.fillRect(sx + 51, sy - 26, 7, 60);
    ctx.fillStyle = '#8a6a42';
    ctx.beginPath();
    ctx.moveTo(sx - 72, sy - 22);
    ctx.lineTo(sx + 72, sy - 22);
    ctx.lineTo(sx + 58, sy - 62);
    ctx.lineTo(sx - 58, sy - 62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a87f4e';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + i * 26 - 12, sy - 24);
      ctx.lineTo(sx + i * 26 - 6, sy - 60);
      ctx.lineTo(sx + i * 26 + 6, sy - 60);
      ctx.lineTo(sx + i * 26 + 12, sy - 24);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5d8a43';
    ctx.beginPath(); ctx.ellipse(sx - 40, sy - 62, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(sx + 30, sy - 62, 30, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWolf(r, w, cam) {
  const { ctx } = r;
  const sx = w.x - cam.x, sy = w.y - cam.y;
  if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) return;
  const bob = Math.sin(w.walkPhase) * 2;
  const f = w.facing;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
  const body = w.flash > 0 ? '#ffffff' : '#6f6f78';
  const darkFur = w.flash > 0 ? '#eeeeee' : '#54545e';
  // Tail.
  ctx.strokeStyle = darkFur;
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(sx - f * 26, sy - 6 + bob); ctx.quadraticCurveTo(sx - f * 40, sy - 2 + bob, sx - f * 38, sy - 16 + bob); ctx.stroke();
  // Body.
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(sx, sy - 4 + bob * 0.5, 28, 14, 0, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.strokeStyle = darkFur;
  ctx.lineWidth = 5;
  const legSwing = Math.sin(w.walkPhase) * 6;
  for (const [lx, ph] of [[-16, 0], [-6, 1], [8, 1], [18, 0]]) {
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy + 4);
    ctx.lineTo(sx + lx + (ph ? legSwing : -legSwing), sy + 12);
    ctx.stroke();
  }
  // Head with ears and snout.
  const hx = sx + f * 28, hy = sy - 14 + bob * 0.5;
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(hx, hy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = darkFur;
  ctx.beginPath(); ctx.moveTo(hx - 8, hy - 8); ctx.lineTo(hx - 4, hy - 20); ctx.lineTo(hx + 1, hy - 9); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 2, hy - 9); ctx.lineTo(hx + 7, hy - 20); ctx.lineTo(hx + 10, hy - 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(hx + f * 11, hy + 3, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(hx + f * 17, hy + 2, 3, 0, Math.PI * 2); ctx.fill();
  // Glowing eyes.
  ctx.fillStyle = w.state === 'chase' ? '#ff3b30' : '#ffb020';
  ctx.beginPath(); ctx.arc(hx + f * 4, hy - 3, 2.5, 0, Math.PI * 2); ctx.fill();
  // Health pips when hurt.
  if (w.hp < 68) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(sx - 20, sy - 38, 40, 5);
    ctx.fillStyle = '#e5484d';
    ctx.fillRect(sx - 20, sy - 38, 40 * (w.hp / 68), 5);
  }
}

function drawDeer(r, d, cam) {
  const { ctx } = r;
  const sx = d.x - cam.x, sy = d.y - cam.y;
  if (sx < -80 || sx > VIEW_W + 80 || sy < -80 || sy > VIEW_H + 80) return;
  const bob = Math.sin(d.walkPhase) * 1.5;
  const f = d.facing;
  const grazing = d.state === 'graze';
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 24, 6, 0, 0, Math.PI * 2); ctx.fill();
  const coat = d.flash > 0 ? '#ffffff' : '#b98a56';
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(sx, sy - 2 + bob * 0.5, 24, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8d9b8';
  ctx.beginPath(); ctx.ellipse(sx + 4, sy + 4, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 4;
  const legSwing = Math.sin(d.walkPhase) * 5;
  for (const [lx, ph] of [[-14, 0], [-5, 1], [7, 1], [16, 0]]) {
    ctx.beginPath();
    ctx.moveTo(sx + lx, sy + 4);
    ctx.lineTo(sx + lx + (ph ? legSwing : -legSwing), sy + 12);
    ctx.stroke();
  }
  // Neck and head; lowered while grazing.
  const hx = sx + f * 24, hy = grazing ? sy - 2 : sy - 26 + bob * 0.5;
  ctx.strokeStyle = coat;
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(sx + f * 16, sy - 8); ctx.lineTo(hx, hy + 4); ctx.stroke();
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.arc(hx, hy, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.ellipse(hx + f * 8, hy + 2, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(hx + f * 3, hy - 2, 2, 0, Math.PI * 2); ctx.fill();
  // Small antlers.
  if (!grazing) {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - 2, hy - 8); ctx.lineTo(hx - 6, hy - 18); ctx.lineTo(hx - 10, hy - 14); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 3, hy - 8); ctx.lineTo(hx + 6, hy - 18); ctx.lineTo(hx + 10, hy - 14); ctx.stroke();
  }
}

function drawPlayer(r, state, cam) {
  const { ctx } = r;
  const p = state.player;
  const sx = p.x - cam.x, sy = p.y - cam.y;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(state.animT * 2) * 0.8;
  const blink = p.hurtCd > 0 && Math.floor(state.animT * 12) % 2 === 0;
  if (blink) return; // hurt flash: the survivor flickers
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 12, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.strokeStyle = '#4a3626';
  ctx.lineWidth = 6;
  const legSwing = p.moving ? Math.sin(p.walkPhase) * 6 : 0;
  ctx.beginPath(); ctx.moveTo(sx - 4, sy + 2); ctx.lineTo(sx - 4 + legSwing, sy + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 4, sy + 2); ctx.lineTo(sx + 4 - legSwing, sy + 12); ctx.stroke();
  // Cloak.
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath();
  ctx.moveTo(sx - 12, sy + 4);
  ctx.quadraticCurveTo(sx - 14, sy - 16, sx - 6, sy - 20);
  ctx.lineTo(sx + 6, sy - 20);
  ctx.quadraticCurveTo(sx + 14, sy - 16, sx + 12, sy + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d3822';
  ctx.fillRect(sx - 12, sy - 2, 24, 4);
  // Hood and face.
  ctx.fillStyle = '#8a5a38';
  ctx.beginPath(); ctx.arc(sx, sy - 24, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(sx + p.facing * 3, sy - 23, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(sx + p.facing * 5, sy - 24, 1.5, 0, Math.PI * 2); ctx.fill();
  // Axe in hand, swinging when attacking.
  const slot = SLOTS[p.selected];
  if (slot.id === 'axe' || p.attackAnim > 0) {
    const ang = p.attackAnim > 0
      ? lerp(-1.9, 0.9, 1 - p.attackAnim / 0.25) * p.facing
      : -0.5 * p.facing;
    ctx.save();
    ctx.translate(sx + p.facing * 10, sy - 8);
    ctx.rotate(ang);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -20); ctx.stroke();
    ctx.fillStyle = '#b9bec8';
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(12 * p.facing, -16); ctx.lineTo(12 * p.facing, -8); ctx.lineTo(0, -10); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Gather target ring.
  if (state.gatherTarget) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(state.gatherTarget.item.x - cam.x, state.gatherTarget.item.y - cam.y, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawParticles(r, state, cam) {
  const { ctx } = r;
  for (const pt of state.particles) {
    const a = clamp(pt.life / pt.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x - cam.x, pt.y - cam.y, pt.size * a + 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRain(r, state) {
  const { ctx } = r;
  const w = state.world;
  if (w.rain <= 0) return;
  ctx.strokeStyle = `rgba(180,200,230,${0.35 * w.rain})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 90 * w.rain; i++) {
    const x = (i * 97.3 + state.animT * 340) % (VIEW_W + 40) - 20;
    const y = (i * 61.7 + state.animT * 520) % (VIEW_H + 40) - 20;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); ctx.stroke();
  }
}

function drawNight(r, state, cam) {
  const { ctx, light, lctx } = r;
  const dark = darkness(state.time);
  if (dark <= 0.05) return;
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8,12,34,${dark * 0.72})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, radius, strength) => {
    const g = lctx.createRadialGradient(x, y, 4, x, y, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, radius, 0, Math.PI * 2); lctx.fill();
  };
  // A little light always follows the survivor.
  hole(state.player.x - cam.x, state.player.y - cam.y, 150, 0.55);
  for (const s of state.world.structures) {
    if (s.type === 'campfire') hole(s.x - cam.x, s.y - cam.y - 10, 230, 0.95);
    if (s.type === 'torch') hole(s.x - cam.x, s.y - cam.y - 20, 140, 0.9);
  }
  ctx.drawImage(light, 0, 0);
}

// ---- HUD ----

function drawBar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(20,16,10,0.65)';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  ctx.fillStyle = fill;
  const inner = clamp(frac, 0, 1) * (w - 4);
  if (inner > 0) {
    roundRect(ctx, x + 2, y + 2, Math.max(6, inner), h - 4, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 5);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(frac * 100)}`, x + w - 8, y + h / 2 + 5);
  ctx.textAlign = 'left';
}

function drawClock(ctx, state) {
  const cx = VIEW_W / 2, cy = 34;
  ctx.fillStyle = 'rgba(20,16,10,0.65)';
  roundRect(ctx, cx - 120, cy - 22, 240, 44, 10);
  ctx.fill();
  // Dial: a sun/moon marker travels the arc.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx - 82, cy, 15, Math.PI, 0); ctx.stroke();
  const t = state.time;
  const ang = Math.PI + t * Math.PI;
  const mx = cx - 82 + Math.cos(ang) * 15;
  const my = cy - Math.sin(ang) * 15;
  ctx.fillStyle = isNight(t) ? '#f4f1de' : '#ffd94d';
  ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(clockLabel(state.day, state.time), cx + 18, cy + 5);
  ctx.textAlign = 'left';
  if (isNight(t)) {
    ctx.fillStyle = '#ffb020';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('NIGHT — wolves hunt', cx + 130, cy + 5);
  }
}

function drawHotbar(ctx, state) {
  const p = state.player;
  const slotW = 64, gap = 8;
  const total = SLOTS.length * slotW + (SLOTS.length - 1) * gap;
  let x = (VIEW_W - total) / 2;
  const y = VIEW_H - 84;
  // Resource chips above the hotbar.
  const res = [
    ['🪵', 'wood', p.inv.wood], ['🪨', 'stone', p.inv.stone],
    ['🫐', 'berry', p.inv.berry], ['🌾', 'fibre', p.inv.fibre],
    ['🍖', 'meat', p.inv.meat], ['🍗', 'cooked', p.inv.cooked],
  ];
  ctx.font = 'bold 14px sans-serif';
  let rx = (VIEW_W - res.length * 74) / 2;
  for (const [icon, , n] of res) {
    ctx.fillStyle = 'rgba(20,16,10,0.6)';
    roundRect(ctx, rx, y - 34, 66, 26, 8);
    ctx.fill();
    ctx.fillStyle = n > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.fillText(`${icon} ${n}`, rx + 8, y - 15);
    rx += 74;
  }
  SLOTS.forEach((slot, i) => {
    const selected = p.selected === i;
    const ok = slotAffordable(p, slot);
    ctx.fillStyle = selected ? 'rgba(242,176,78,0.95)' : 'rgba(20,16,10,0.7)';
    roundRect(ctx, x, y, slotW, slotW, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = selected ? 3 : 1;
    roundRect(ctx, x, y, slotW, slotW, 10);
    ctx.stroke();
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = ok || slot.id === 'axe' ? 1 : 0.45;
    ctx.fillText({ axe: '🪓', torch: '🔥', campfire: '⛺', wall: '🧱' }[slot.id], x + slotW / 2, y + 34);
    ctx.globalAlpha = 1;
    ctx.fillStyle = selected ? '#20160a' : '#fff';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(slot.name, x + slotW / 2, y + 52);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '10px sans-serif';
    ctx.fillText(`[${i + 1}]`, x + slotW / 2, y - 6);
    x += slotW + gap;
  });
  ctx.textAlign = 'left';
}

function drawMessages(ctx, state) {
  const recent = state.messages.slice(-3);
  ctx.font = '13px sans-serif';
  let y = VIEW_H - 170;
  recent.forEach((m, i) => {
    const alpha = 1 - (recent.length - 1 - i) * 0.3;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(20,16,10,0.6)';
    const w = ctx.measureText(m).width + 18;
    roundRect(ctx, 16, y - 16, w, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(m, 25, y);
    y += 26;
  });
  ctx.globalAlpha = 1;
}

function drawObjective(ctx, state) {
  const p = state.player;
  const goal = !state.world.structures.some((s) => s.type === 'campfire')
    ? 'Gather 5 wood + 3 stone, then build a campfire [3]'
    : !state.world.structures.some((s) => s.type === 'shelter')
      ? 'Raise a shelter over your fire [B]'
      : isNight(state.time)
        ? 'Night! Stay in the firelight — wolves fear it'
        : 'Survive! Gather, craft, and outlast the night';
  ctx.font = 'bold 13px sans-serif';
  const w = Math.min(ctx.measureText('★ ' + goal).width + 20, VIEW_W - 420);
  ctx.fillStyle = 'rgba(20,16,10,0.6)';
  roundRect(ctx, VIEW_W - w - 16, 14, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('★ ' + goal, VIEW_W - w - 6, 32);
}

// ---- the frame ----

export function render(r, state) {
  const { ctx } = r;
  const cam = state.cam;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(r, state, cam);
  drawGround(r, state, cam);
  const w = state.world;
  for (const rock of w.rocks) drawRock(r, rock, cam);
  for (const b of w.bushes) drawBush(r, b, cam);
  for (const t of w.trees) if (t.hp > 0) drawTree(r, t, cam, state.animT);
  // Depth order: structures and creatures sorted by y, player among them.
  const actors = [];
  for (const s of w.structures) actors.push({ y: s.y, draw: () => drawStructure(r, s, cam, state.animT) });
  for (const d of state.deer) actors.push({ y: d.y, draw: () => drawDeer(r, d, cam) });
  for (const wolf of state.wolves) actors.push({ y: wolf.y, draw: () => drawWolf(r, wolf, cam) });
  actors.push({ y: state.player.y, draw: () => drawPlayer(r, state, cam) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();
  drawParticles(r, state, cam);
  drawNight(r, state, cam);
  drawRain(r, state);
  // HUD.
  drawBar(ctx, 16, 14, 210, 26, state.player.hp / 100, '#d64545', 'Health', '♥');
  drawBar(ctx, 16, 48, 210, 26, state.player.hunger / 100, '#e8912d', 'Hunger', '🍗');
  drawClock(ctx, state);
  drawObjective(ctx, state);
  drawHotbar(ctx, state);
  drawMessages(ctx, state);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD move · E gather · Click chop / build · F eat · Q cook · B shelter · M mute', 16, VIEW_H - 12);
  if (state.gameOver) {
    ctx.fillStyle = 'rgba(10,8,6,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('The wilds claimed you…', VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.font = '18px sans-serif';
    ctx.fillText(`You survived ${state.day - 1} night${state.day === 2 ? '' : 's'} in Emberwood. Press R to try again.`, VIEW_W / 2, VIEW_H / 2 + 24);
    ctx.textAlign = 'left';
  }
}
