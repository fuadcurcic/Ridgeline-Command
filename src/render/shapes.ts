export type Ctx = CanvasRenderingContext2D;

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}
export function circle(g: Ctx, x: number, y: number, r: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}
export function triangle(g: Ctx, a: number, b: number, c: number, d: number, e: number, f: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fill();
}
export function ellipse(g: Ctx, x: number, y: number, rx: number, ry: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
}
/** Stable pseudo-random number in [0,1) for a tile, so decorations never flicker. */
export function hash(x: number, y: number, k: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return n - Math.floor(n);
}
