import { MAP_H, MAP_W, type Palette } from '../data/levels';
import { DIRS, inBounds } from '../engine/battle';
import { PALETTES, TILE as T, type Colors } from './palette';
import { circle, ellipse, hash, roundRect, triangle, type Ctx } from './shapes';
import { drawBridgeDeck, drawTerrainTile } from './sprites';

const isWater = (t: string) => t === '~' || t === 'b';
const isRoad = (t: string) => t === '=' || t === 'b';

/** Paints the static map once into `g`. Returns true if it used the image tiles, false if it fell back to drawing. */
export function paintTerrain(g: Ctx, map: string[], pal: Palette): boolean {
  const ter = (x: number, y: number) => map[y][x], P = PALETTES[pal];
  // Image tiles (public/assets); falls back to the drawing below if any is missing.
  let ok = true;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) ok = drawTerrainTile(g, map, x, y, T, pal) && ok;
  if (ok) { gridLines(g); return true }
  g.fillStyle = P.f1; g.fillRect(0, 0, MAP_W * T, MAP_H * T);

  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const X = x * T, Y = y * T;
    for (let i = 0; i < 6; i++) { g.fillStyle = P.f2; g.fillRect(X + hash(x, y, i) * 40, Y + hash(x, y, i + 9) * 40, 8 + hash(x, y, i + 3) * 10, 5) }
    g.strokeStyle = P.tuft; g.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const tx = X + 4 + hash(x, y, i + 20) * 38, ty = Y + 6 + hash(x, y, i + 30) * 36;
      g.beginPath(); g.moveTo(tx, ty + 4); g.lineTo(tx - 2, ty - 1); g.moveTo(tx, ty + 4); g.lineTo(tx + 2, ty - 1); g.stroke();
    }
    if (hash(x, y, 50) > 0.7) circle(g, X + 6 + hash(x, y, 51) * 36, Y + 6 + hash(x, y, 52) * 36, 1.8, P.dot);
  }

  // water with foam where it meets land
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (!isWater(ter(x, y))) continue;
    const X = x * T, Y = y * T;
    g.fillStyle = P.w1; g.fillRect(X, Y, T, T);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny) || isWater(ter(nx, ny))) continue;
      for (const [col, off] of [[P.foam, 0], [P.w2, 4]] as const) {
        g.fillStyle = col;
        if (dx === 1) g.fillRect(X + T - 4 - off, Y, 4, T);
        if (dx === -1) g.fillRect(X + off, Y, 4, T);
        if (dy === 1) g.fillRect(X, Y + T - 4 - off, T, 4);
        if (dy === -1) g.fillRect(X, Y + off, T, 4);
      }
    }
  }

  // roads
  const roadAt = (a: number, b: number) => ter(Math.max(0, Math.min(MAP_W - 1, a)), Math.max(0, Math.min(MAP_H - 1, b))) === '=';
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (ter(x, y) !== '=') continue;
    const X = x * T, Y = y * T, arms: [number, number][] = [];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      const joins = inBounds(nx, ny) ? isRoad(ter(nx, ny)) : inBounds(x - dx, y - dy) && isRoad(ter(x - dx, y - dy));
      if (joins) arms.push([dx, dy]);
    }
    for (const [col, w] of [[P.r2, 30], [P.r1, 24]] as const) {
      g.fillStyle = col; const h = w / 2;
      g.fillRect(X + T / 2 - h, Y + T / 2 - h, w, w);
      for (const [dx, dy] of arms) {
        if (dx === 1) g.fillRect(X + T / 2, Y + T / 2 - h, T / 2, w);
        if (dx === -1) g.fillRect(X, Y + T / 2 - h, T / 2, w);
        if (dy === 1) g.fillRect(X + T / 2 - h, Y + T / 2, w, T / 2);
        if (dy === -1) g.fillRect(X + T / 2 - h, Y, w, T / 2);
      }
      for (const dx of [-1, 1]) for (const dy of [-1, 1])
        if (roadAt(x + dx, y) && roadAt(x, y + dy) && roadAt(x + dx, y + dy)) g.fillRect(dx > 0 ? X + T / 2 : X, dy > 0 ? Y + T / 2 : Y, T / 2, T / 2);
    }
    g.fillStyle = P.r2;
    for (let i = 0; i < 4; i++) g.fillRect(X + 8 + hash(x, y, i + 60) * 30, Y + 8 + hash(x, y, i + 70) * 30, 3, 2);
  }

  // bridges
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (ter(x, y) === 'b') drawDeck(g, map, x, y);

  // forests and mountains
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const t = ter(x, y), X = x * T, Y = y * T;
    if (t === 'f') {
      const spots = [[14, 16], [32, 14], [22, 30], [38, 32], [10, 36]];
      spots.forEach(([sx, sy], i) => drawTree(g, P, X + sx + (hash(x, y, i) * 6 - 3), Y + sy + (hash(x, y, i + 5) * 6 - 3)));
    }
    if (t === 'M') {
      ellipse(g, X + 26, Y + 40, 20, 6, '#0002');
      const peak = (bx: number, bw: number, ht: number) => {
        triangle(g, bx, Y + 42, bx + bw / 2, Y + 42 - ht, bx + bw, Y + 42, P.m1);
        triangle(g, bx + bw / 2, Y + 42 - ht, bx + bw, Y + 42, bx + bw / 2 + bw * 0.12, Y + 42, P.m2);
        triangle(g, bx + bw / 2 - bw * 0.16, Y + 42 - ht * 0.7, bx + bw / 2, Y + 42 - ht, bx + bw / 2 + bw * 0.16, Y + 42 - ht * 0.7, P.cap);
      };
      peak(X + 18, 28, 24 + hash(x, y, 1) * 6);
      peak(X + 3, 30, 32 + hash(x, y, 2) * 6);
    }
  }

  gridLines(g);
  return false;
}

/** The drawn deck of the bridge at x,y, running the way the road does. */
function drawDeck(g: Ctx, map: string[], x: number, y: number) {
  const horizontal = (inBounds(x - 1, y) && isRoad(map[y][x - 1])) || (inBounds(x + 1, y) && isRoad(map[y][x + 1]));
  g.save(); g.translate(x * T + T / 2, y * T + T / 2); if (!horizontal) g.rotate(Math.PI / 2);
  roundRect(g, -T / 2, -15, T, 30, 2, '#6b4423');
  for (let i = 0; i < 8; i++) roundRect(g, -T / 2 + i * 6 + 1, -13, 4.5, 26, 1, i % 2 ? '#a06a3a' : '#93602f');
  g.fillStyle = '#4a2e16'; g.fillRect(-T / 2, -17, T, 3); g.fillRect(-T / 2, 14, T, 3);
  g.restore();
}

/**
 * Paints the bridge decks alone into `g`, clear everywhere else, the same way paintTerrain did (`images`: it used the
 * image tiles). Drawn back over a boat passing under a bridge, so the boat goes under the deck.
 */
export function paintBridgeDecks(g: Ctx, map: string[], pal: Palette, images: boolean) {
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (map[y][x] !== 'b') continue;
    if (images) drawBridgeDeck(g, map, x, y, T, pal); else drawDeck(g, map, x, y);
  }
}

function gridLines(g: Ctx) {
  g.strokeStyle = '#00000014'; g.lineWidth = 1;
  for (let i = 1; i < MAP_W; i++) { g.beginPath(); g.moveTo(i * T + 0.5, 0); g.lineTo(i * T + 0.5, MAP_H * T); g.stroke() }
  for (let i = 1; i < MAP_H; i++) { g.beginPath(); g.moveTo(0, i * T + 0.5); g.lineTo(MAP_W * T, i * T + 0.5); g.stroke() }
}

function drawTree(g: Ctx, P: Colors, px: number, py: number) {
  if (P.trees === 'round') {
    circle(g, px + 2, py + 8, 9, '#0003'); circle(g, px, py, 10, P.tree2); circle(g, px - 2, py - 2, 8, P.tree); circle(g, px - 4, py - 4, 3, '#ffffff30');
  } else if (P.trees === 'cactus') {
    circle(g, px, py + 9, 7, '#0002');
    roundRect(g, px - 3, py - 9, 6, 18, 3, P.tree); roundRect(g, px - 9, py - 4, 4, 8, 2, P.tree2); roundRect(g, px + 5, py - 7, 4, 8, 2, P.tree2);
    g.fillStyle = P.tree2; g.fillRect(px - 7, py + 1, 5, 3); g.fillRect(px + 2, py - 1, 5, 3);
  } else {
    g.fillStyle = '#5a3b22'; g.fillRect(px - 1.5, py + 6, 3, 6); circle(g, px + 3, py + 11, 6, '#0002');
    triangle(g, px - 10, py + 7, px, py - 12, px + 10, py + 7, P.tree2);
    triangle(g, px - 8, py + 1, px, py - 14, px + 8, py + 1, P.tree);
    if (P.trees === 'snowpine') { triangle(g, px - 4, py - 6, px, py - 14, px + 4, py - 6, '#fff'); g.fillStyle = '#ffffffcc'; g.fillRect(px - 9, py + 5, 7, 2) }
  }
}

/** Animated ripples, drawn every frame on top of the painted map. */
export function drawWaterShimmer(g: Ctx, map: string[], P: Colors, now: number) {
  g.strokeStyle = P.w2; g.lineWidth = 2;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    if (map[y][x] !== '~') continue;
    for (let i = 0; i < 2; i++) {
      const o = (now / 40 + hash(x, y, i) * 48) % 40, yy = y * T + 14 + i * 18 + hash(x, y, i + 3) * 6;
      g.beginPath(); g.moveTo(x * T + o - 4, yy); g.quadraticCurveTo(x * T + o, yy - 3, x * T + o + 4, yy); g.stroke();
    }
  }
}
