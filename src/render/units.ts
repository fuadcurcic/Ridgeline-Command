import { UNITS, type Team, type UnitType } from '../data/rules';
import { TEAM_COLORS } from './palette';
import { unitSprite } from './sprites';
import { circle, ellipse, roundRect, triangle, type Ctx } from './shapes';

/** Draws one unit centred on x,y. face = 1 looks right, -1 looks left. */
export function drawUnit(g: Ctx, type: UnitType, x: number, y: number, team: Team, face: number, now: number) {
  const k = TEAM_COLORS[team];
  g.save(); g.translate(x, y);
  const img = unitSprite(type, team); // image art from public/assets, if loaded
  const sea = UNITS[type].mc === 'sea';
  if (sea) g.translate(0, Math.sin(now / 520 + x / 40) * 1.2); // boats ride the swell
  if (img) {
    if (UNITS[type].mc === 'air') g.translate(0, -4 + Math.sin(now / 300 + x) * 2);
    g.scale(face, 1); g.drawImage(img, -26, -28, 52, 52); g.restore(); return;
  }
  if (UNITS[type].mc === 'air') {
    ellipse(g, 4, 16, 14, 4, '#0003');
    g.translate(0, -4 + Math.sin(now / 300 + x) * 2);
  }
  g.scale(face, 1);
  switch (type) {
    case 'rifle':
      ellipse(g, 0, 16, 11, 3.5, '#0003');
      g.fillStyle = k.dark; g.fillRect(-6, 3, 5, 11); g.fillRect(1, 3, 5, 11);
      g.fillStyle = '#262626'; g.fillRect(-7, 13, 6, 3); g.fillRect(1, 13, 7, 3);
      roundRect(g, -8, -8, 16, 13, 4, k.main);
      g.fillStyle = '#000a'; g.fillRect(-8, 0, 16, 2);
      g.fillStyle = '#2b2b2b'; g.fillRect(2, -3, 15, 4); g.fillRect(7, 1, 3, 5); g.fillRect(-1, -2, 4, 3);
      g.fillStyle = k.dark; g.fillRect(1, -4, 7, 4);
      circle(g, 0, -12, 5.5, '#e9c29a');
      g.fillStyle = k.dark; g.beginPath(); g.arc(0, -13, 7, Math.PI, 0); g.fill(); g.fillRect(-8, -13.5, 16, 2.5);
      g.fillStyle = k.light; g.fillRect(-3, -18, 4, 2);
      break;
    case 'rocket':
      ellipse(g, 0, 16, 12, 3.5, '#0003');
      g.fillStyle = k.dark; g.fillRect(-7, 6, 12, 5); g.fillRect(2, 6, 5, 9); g.fillRect(-9, 9, 6, 6);
      g.fillStyle = '#262626'; g.fillRect(2, 13, 7, 3); g.fillRect(-10, 13, 5, 3);
      roundRect(g, -8, -6, 15, 14, 4, k.main);
      g.save(); g.rotate(-0.12);
      roundRect(g, -17, -14, 32, 7, 3, '#4f5a3c'); g.fillStyle = k.main; g.fillRect(-6, -14, 4, 7);
      triangle(g, 15, -15, 21, -10.5, 15, -6, '#c9c9b8'); g.fillStyle = '#222'; g.fillRect(-18, -13, 3, 5);
      g.restore();
      circle(g, 0, -9, 5, '#e9c29a');
      g.fillStyle = k.dark; g.beginPath(); g.arc(0, -10, 6.5, Math.PI, 0); g.fill(); g.fillRect(-7.5, -10.5, 15, 2.5);
      break;
    case 'car':
      ellipse(g, 0, 15, 19, 4, '#0003');
      circle(g, -11, 10, 5.5, '#222'); circle(g, 11, 10, 5.5, '#222'); circle(g, -11, 10, 2, '#888'); circle(g, 11, 10, 2, '#888');
      g.fillStyle = k.main; g.beginPath(); g.moveTo(-19, 8); g.lineTo(-17, -3); g.lineTo(12, -3); g.lineTo(19, 2); g.lineTo(19, 8); g.closePath(); g.fill();
      g.fillStyle = k.dark; g.fillRect(-19, 5, 38, 3);
      roundRect(g, -9, -11, 14, 9, 3, k.dark); g.fillStyle = '#1c1c1c'; g.fillRect(4, -9, 14, 2.5);
      g.fillStyle = k.light; g.fillRect(8, -1, 6, 3);
      break;
    case 'heavytank': // drawn only if its picture failed to load: a battle tank, drawn bigger and with a longer gun
      g.scale(1.15, 1.15); g.fillStyle = '#1f1f1f'; g.fillRect(18, -9.5, 7, 4.5);
    // falls through
    case 'tank':
      ellipse(g, 0, 16, 21, 4, '#0003');
      roundRect(g, -19, 4, 38, 11, 5.5, '#2d2d2d');
      for (let i = -13; i <= 13; i += 6.5) circle(g, i, 9.5, 3, '#6b6b6b');
      roundRect(g, -17, -3, 34, 9, 3, k.main); g.fillStyle = k.dark; g.fillRect(-17, 3, 34, 3);
      roundRect(g, -9, -12, 17, 10, 4, k.dark); roundRect(g, -7, -11, 10, 3, 1.5, k.main);
      g.fillStyle = '#1f1f1f'; g.fillRect(7, -9, 15, 3.5); g.fillRect(20, -10, 3, 5.5);
      break;
    case 'artillery': // drawn only if its picture failed to load: a truck with a rocket pod tilted up
      ellipse(g, 0, 16, 20, 4, '#0003');
      g.save(); g.rotate(-0.38); roundRect(g, -20, -10, 26, 10, 2, k.dark);
      g.fillStyle = '#e9e4d0'; for (const yy of [-8.5, -5, -1.5]) g.fillRect(6, yy - 1, 6, 2.2); g.restore();
      g.fillStyle = k.main; g.fillRect(-19, 2, 28, 7);
      roundRect(g, 8, -6, 11, 15, 3, k.main); g.fillStyle = '#9fd2f2'; g.fillRect(12, -3, 5, 4);
      for (const wx of [-13, -3, 13]) { circle(g, wx, 11, 4.5, '#222'); circle(g, wx, 11, 1.8, '#888') }
      break;
    case 'gunboat': case 'missileboat': case 'flakboat': // drawn only if their pictures failed to load
      ellipse(g, 0, 15, 24, 4, '#0b3a6640');
      g.fillStyle = k.main; g.beginPath(); g.moveTo(-24, 3); g.lineTo(17, 3); g.lineTo(25, 0); g.lineTo(19, 14); g.lineTo(-21, 14); g.closePath(); g.fill();
      g.fillStyle = k.dark; g.fillRect(-21, 11, 39, 3);
      if (type === 'missileboat') {
        roundRect(g, -2, -6, 12, 9, 2, '#ebe6d8');
        g.save(); g.translate(-12, -2); g.rotate(-0.35); roundRect(g, -10, -6, 18, 8, 2, k.dark); g.fillStyle = '#e9e4d0'; g.fillRect(8, -5, 4, 2); g.fillRect(8, -1.5, 4, 2); g.restore();
      } else {
        roundRect(g, -9, -7, 13, 10, 2, '#ebe6d8');
        if (type === 'gunboat') { roundRect(g, 7, -3, 9, 6, 3, k.dark); g.fillStyle = '#2b2b28'; g.fillRect(13, -2, 11, 2.5) }
        else for (const gx of [-17, 9]) { roundRect(g, gx, -3, 8, 6, 3, k.dark); g.fillStyle = '#2b2b28'; g.save(); g.translate(gx + 4, -1); g.rotate(-1); g.fillRect(0, -2.5, 12, 1.8); g.fillRect(0, 1, 12, 1.8); g.restore() }
      }
      break;
    case 'fighter':
      triangle(g, -4, -2, -14, -19, 4, -2, k.dark); triangle(g, -4, 2, -14, 19, 4, 2, k.dark);
      triangle(g, -16, -1, -20, -8, -12, -1, k.dark); triangle(g, -16, 1, -20, 8, -12, 1, k.dark);
      ellipse(g, 0, 0, 20, 4.5, k.main);
      triangle(g, 18, -3, 25, 0, 18, 3, k.main);
      ellipse(g, 7, 0, 5, 2.4, k.light);
      circle(g, -6, -11, 2, '#fff'); circle(g, -6, 11, 2, '#fff');
      break;
    case 'bomber':
      roundRect(g, -4, -22, 11, 44, 4, k.dark);
      roundRect(g, -19, -8, 6, 16, 2, k.dark);
      ellipse(g, -1, 0, 21, 5.5, k.main);
      for (const s of [-12, 12]) { roundRect(g, 1, s - 3, 9, 6, 2, '#333'); g.fillStyle = '#ffffff55'; g.fillRect(10, s - 7, 1.5, 14) }
      ellipse(g, 14, 0, 5, 3, k.light);
      g.fillStyle = '#0005'; g.fillRect(-12, -2, 4, 4);
      break;
  }
  g.restore();
}

/** A small canvas with one unit on it, for the side panel and field manual. */
export function unitIcon(type: UnitType, team: Team, size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!;
  g.scale((size * 2) / 48, (size * 2) / 48);
  drawUnit(g, type, 24, 26, team, 1, 0);
  return c;
}
