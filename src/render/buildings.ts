// Headquarters: painted into the terrain layer once per battle. Capture progress is drawn on top every frame.
import type { Team } from '../data/rules';
import { TEAM_COLORS, TILE as T } from './palette';
import { circle, ellipse, roundRect, type Ctx } from './shapes';

/** A headquarters on square x, y: a small fort flying its side's flag. */
export function drawBuilding(g: Ctx, x: number, y: number, team: Team) {
  const X = x * T, Y = y * T, k = TEAM_COLORS[team];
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

/** A unit standing on a headquarters hides the fort: its flag on the left edge of the square shows the building is still there. */
export function drawHqFlag(g: Ctx, x: number, y: number, team: Team) {
  const X = x * T, Y = y * T;
  g.fillStyle = '#2b241b'; g.fillRect(X + 2, Y + 12, 4, 21); // outline, so it shows on any unit and terrain
  g.fillStyle = '#e9dfc4'; g.fillRect(X + 3, Y + 13, 2, 19); // pole
  roundRect(g, X + 4, Y + 12, 12, 9, 1.5, '#2b241b');
  roundRect(g, X + 5, Y + 13, 10, 7, 1.5, TEAM_COLORS[team].main);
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

/** A small canvas with a headquarters on it, for the side panel. */
export function buildingIcon(team: Team, size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  g.scale((size * 2) / T, (size * 2) / T);
  drawBuilding(g, 0, 0, team);
  return c;
}
