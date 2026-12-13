// Headquarters and factories: painted into the terrain layer once per battle. Oil rigs change hands, so they are drawn
// every frame, under the units. Capture progress is drawn on top every frame.
import type { Team } from '../data/rules';
import { TEAM_COLORS, TILE as T } from './palette';
import { circle, ellipse, roundRect, type Ctx } from './shapes';
import { sprite } from './sprites';

/** A headquarters on square x, y: the image from public/assets, or else a small fort flying its side's flag. */
export function drawBuilding(g: Ctx, x: number, y: number, team: Team) {
  const X = x * T, Y = y * T, k = TEAM_COLORS[team];
  const img = sprite(`buildings/hq_${team === 0 ? 'blue' : 'red'}`);
  if (img) { g.drawImage(img, X, Y, T, T); return }
  ellipse(g, X + 24, Y + 41, 20, 5, '#0004'); // shadow
  g.fillStyle = '#5b5040'; g.fillRect(X + 23, Y + 2, 2, 16); // flagpole
  roundRect(g, X + 25, Y + 3, 13, 8, 1.5, k.main); // flag
  roundRect(g, X + 7, Y + 19, 34, 22, 3, '#d8cfb6'); // walls
  g.fillStyle = '#b3a98e';
  for (let i = 0; i < 4; i++) g.fillRect(X + 7 + i * 9.3, Y + 15, 6, 5); // battlements
  roundRect(g, X + 7, Y + 36, 34, 5, 2, '#b3a98e'); // footing
  g.fillStyle = k.dark; g.fillRect(X + 10, Y + 24, 6, 5); g.fillRect(X + 32, Y + 24, 6, 5); // windows
  roundRect(g, X + 19, Y + 27, 10, 14, 4, '#4b3a28'); // door
}

/** A factory on square x, y: the image from public/assets, or else a workshop with a saw-tooth roof and a chimney. */
export function drawFactory(g: Ctx, x: number, y: number, team: Team) {
  const X = x * T, Y = y * T, k = TEAM_COLORS[team];
  const img = sprite(`buildings/factory_${team === 0 ? 'blue' : 'red'}`);
  if (img) { g.drawImage(img, X, Y, T, T); return }
  ellipse(g, X + 24, Y + 41, 21, 5, '#0004'); // shadow
  roundRect(g, X + 33, Y + 6, 6, 18, 1.5, '#8a8172'); // chimney
  roundRect(g, X + 6, Y + 20, 36, 21, 2, '#d8cfb6'); // walls
  g.fillStyle = '#b3a98e';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(X + 6 + i * 12, Y + 20); g.lineTo(X + 6 + i * 12, Y + 13); g.lineTo(X + 18 + i * 12, Y + 20); g.fill() } // saw-tooth roof
  roundRect(g, X + 17, Y + 27, 14, 14, 2, '#6b6457'); // big door
  g.fillStyle = k.main; g.fillRect(X + 6, Y + 36, 36, 5); // stripe in its side's colour
}

/** The colours of an oil rig's owner: a side's, or white and grey for nobody's. */
const ownerColors = (team: Team | null) => team === null ? { main: '#f4f2ea', dark: '#8a877d', light: '#ffffff', name: 'Nobody' } : TEAM_COLORS[team];
const ownerArt = (team: Team | null) => team === null ? 'neutral' : team === 0 ? 'blue' : 'red';

/**
 * An oil rig on square x, y, flying its owner's flag (white for nobody's): a pumpjack on land, a platform on legs at
 * sea. The image from public/assets, or else a small canvas drawing.
 */
export function drawRig(g: Ctx, x: number, y: number, team: Team | null, sea: boolean) {
  const X = x * T, Y = y * T, k = ownerColors(team);
  const img = sprite(`buildings/${sea ? 'oilrig' : 'oil'}_${ownerArt(team)}`);
  if (img) { g.drawImage(img, X, Y, T, T); return }
  ellipse(g, X + 24, Y + 42, 19, 4, '#0004');
  if (sea) for (const lx of [10, 18, 30, 38]) roundRect(g, X + lx - 2, Y + 28, 4, 14, 1, '#8d887a');
  roundRect(g, X + 6, Y + (sea ? 25 : 36), 36, 5, 1.5, sea ? k.main : '#8d887a'); // deck, or the pump's base
  g.strokeStyle = '#d9d4c3'; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(X + 20, Y + (sea ? 25 : 36)); g.lineTo(X + 25, Y + 8); g.lineTo(X + 30, Y + (sea ? 25 : 36)); g.stroke(); // derrick
  if (!sea) roundRect(g, X + 9, Y + 13, 30, 5, 2, k.main); // the pump's beam
  g.fillStyle = '#2b241b'; g.fillRect(X + 37, Y + 6, 2, 14);
  roundRect(g, X + 39, Y + 6, 8, 6, 1, k.main); // flag
}

/** A unit standing on a headquarters, factory or oil rig hides it: its flag on the left edge of the square shows the building is still there. */
export function drawBuildingFlag(g: Ctx, x: number, y: number, team: Team | null) {
  const X = x * T, Y = y * T;
  g.fillStyle = '#2b241b'; g.fillRect(X + 2, Y + 12, 4, 21); // outline, so it shows on any unit and terrain
  g.fillStyle = '#e9dfc4'; g.fillRect(X + 3, Y + 13, 2, 19); // pole
  roundRect(g, X + 4, Y + 12, 12, 9, 1.5, '#2b241b');
  roundRect(g, X + 5, Y + 13, 10, 7, 1.5, ownerColors(team).main);
}

/** A capture under way: a ring in the capturing side's colour and one pip per turn needed, filled for each turn done. */
export function drawCapture(g: Ctx, x: number, y: number, done: number, total: number, by: Team, pulse: number) {
  const X = x * T, Y = y * T, k = TEAM_COLORS[by];
  g.save();
  g.strokeStyle = k.main; g.globalAlpha = 0.55 + 0.45 * pulse; g.lineWidth = 3; g.setLineDash([7, 4]);
  g.strokeRect(X + 2.5, Y + 2.5, T - 5, T - 5);
  g.restore();
  const top = y > 0 ? Y - 8 : Y + 2, w = total * 12 + 6;
  roundRect(g, X + T / 2 - w / 2, top, w, 14, 7, '#111d');
  for (let i = 0; i < total; i++) circle(g, X + T / 2 - w / 2 + 9 + i * 12, top + 7, 4, i < done ? k.light : '#ffffff40');
}

/** A small canvas with an oil rig on it, for the side panel. */
export function rigIcon(team: Team | null, sea: boolean, size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  g.scale((size * 2) / T, (size * 2) / T);
  drawRig(g, 0, 0, team, sea);
  return c;
}

/** A small canvas with a headquarters (or a factory) on it, for the side panel. */
export function buildingIcon(team: Team, size: number, factory = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  g.scale((size * 2) / T, (size * 2) / T);
  (factory ? drawFactory : drawBuilding)(g, 0, 0, team);
  return c;
}
