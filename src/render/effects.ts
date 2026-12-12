import { circle, roundRect, type Ctx } from './shapes';

type Fx =
  | { k: 'shot'; x1: number; y1: number; x2: number; y2: number; col: string; t0: number; d: number }
  | { k: 'boom'; x: number; y: number; r: number; t0: number; d: number }
  | { k: 'text'; x: number; y: number; text: string; t0: number; d: number };

/** Short-lived visual effects: tracers, explosions and floating damage numbers. */
export class Effects {
  private list: Fx[] = [];
  shot(x1: number, y1: number, x2: number, y2: number, col: string, delay = 0) { this.list.push({ k: 'shot', x1, y1, x2, y2, col, t0: performance.now() + delay, d: 230 }) }
  boom(x: number, y: number, r: number, delay = 0, d = 300) { this.list.push({ k: 'boom', x, y, r, t0: performance.now() + delay, d }) }
  text(x: number, y: number, text: string) { this.list.push({ k: 'text', x, y, text, t0: performance.now(), d: 1000 }) }
  clear() { this.list = [] }

  draw(g: Ctx, now: number) {
    this.list = this.list.filter(f => now - f.t0 < f.d);
    for (const f of this.list) {
      const p = (now - f.t0) / f.d;
      if (p < 0) continue;
      g.globalAlpha = 1 - p;
      if (f.k === 'shot') {
        const q = Math.min(1, p * 2);
        g.strokeStyle = f.col; g.lineWidth = 3;
        g.beginPath(); g.moveTo(f.x1, f.y1); g.lineTo(f.x1 + (f.x2 - f.x1) * q, f.y1 + (f.y2 - f.y1) * q); g.stroke();
        circle(g, f.x1, f.y1, 5 * (1 - p), '#fff6c0');
      } else if (f.k === 'boom') {
        circle(g, f.x, f.y, f.r * (0.4 + p), '#ffb43a'); circle(g, f.x, f.y, f.r * (0.25 + p * 0.6), '#fff3c4');
        g.globalAlpha = (1 - p) * 0.6; circle(g, f.x + 3, f.y - f.r * p, f.r * p * 0.9, '#555');
      } else {
        g.globalAlpha = Math.min(1, (1 - p) * 2);
        g.font = '800 18px Barlow,sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#000';
        const y = f.y - p * 22; g.strokeText(f.text, f.x, y); g.fillStyle = '#fff'; g.fillText(f.text, f.x, y);
      }
      g.globalAlpha = 1;
    }
  }
}

/** A text tag centred on x, kept between `left` and `right` (the part of the map in view). */
export function label(g: Ctx, text: string, x: number, y: number, left: number, right: number) {
  g.font = '700 14px Barlow,sans-serif';
  const w = g.measureText(text).width + 14;
  const tx = Math.max(left + 2, Math.min(right - w - 2, x - w / 2));
  roundRect(g, tx, y, w, 22, 5, '#111d');
  g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(text, tx + 7, y + 16);
}
