/// <reference types="vite/client" />
// Loads the image art in public/assets and picks the right autotile pieces.
// Units and buildings are PNGs, loaded before the game starts. Map tiles are SVGs, loaded once per map
// palette with that palette's colours swapped in (see RECOLOR): the art is green, and the pine, desert and
// snow maps get their own copies. Every function returns undefined (or false) when an image is missing,
// so callers can fall back to the old canvas drawing.
import type { Palette } from '../data/levels';
import { UNIT_ORDER, type Team, type UnitType } from '../data/rules';

/** Units, headquarters, factories and oil rigs (on land and at sea; neutral for nobody's). Team 0 is blue (Azure), team 1 red (Ember). */
const PICTURES = [
  ...UNIT_ORDER.flatMap(u => [`units/${u}_blue`, `units/${u}_red`]),
  'buildings/hq_blue', 'buildings/hq_red', 'buildings/factory_blue', 'buildings/factory_red',
  ...['oil', 'oilrig'].flatMap(b => [`buildings/${b}_blue`, `buildings/${b}_red`, `buildings/${b}_neutral`]),
];

/** The map tiles the game draws. The art set has more (river pieces, hills) that no map uses yet. */
const SIDE_KEYS = ['none', 'n', 'e', 's', 'w', 'ne', 'ns', 'nw', 'es', 'ew', 'sw', 'nes', 'new', 'nsw', 'esw', 'nesw'];
const TILES = [
  'tiles/grass_0', 'tiles/grass_1', 'tiles/grass_2', 'tiles/grass_3',
  'tiles/sea_0', 'tiles/sea_1', 'tiles/sea_2',
  'tiles/forest_0', 'tiles/forest_1', 'tiles/forest_pine',
  'tiles/mountain_0', 'tiles/mountain_1',
  'tiles/bridge_deck_ew', 'tiles/bridge_deck_ns',
  ...SIDE_KEYS.map(k => `tiles/road/road_${k}`),
  ...SIDE_KEYS.map(k => `tiles/shore/shore_${k}`),
  'tiles/shore/corner_ne', 'tiles/shore/corner_se', 'tiles/shore/corner_sw', 'tiles/shore/corner_nw',
];

/**
 * Colour swaps that turn the green map tiles into the other palettes' looks: art colour -> new colour.
 * The grass palette uses the art as it is. The art colours come from tools/art/gen.py.
 * Colours not listed (outlines, bridges, foam) stay as they are.
 */
const RECOLOR: Partial<Record<Palette, Record<string, string>>> = {
  pine: {
    // grass, tufts, flowers
    '#7db446': '#6fa64a', '#93c95a': '#80b65a', '#6aa03b': '#5e9340', '#4e8a2c': '#457a2e', '#5f9a35': '#548a38',
    '#f6e27a': '#dfe9a8', '#c9762e': '#a3b56a',
    // water
    '#4a98e0': '#3f8cc8', '#2b78c8': '#2a6fae', '#6cb6ec': '#5ea6da',
    // pine trees, grey rock
    '#2d7a3a': '#24653a', '#1f5f2c': '#174a29',
    '#e4dbc0': '#d6d4cc', '#c8bb98': '#b5b2a7', '#9b8c6a': '#8f8c82', '#7d6f51': '#6f6c64',
  },
  sand: {
    '#7db446': '#e4c27e', '#93c95a': '#eccf92', '#6aa03b': '#d9b56f', '#4e8a2c': '#b8935a', '#5f9a35': '#c9a466',
    '#f6e27a': '#d98a5e', '#c9762e': '#a0512c',
    '#4a98e0': '#2fa4c4', '#2b78c8': '#1d84a6', '#6cb6ec': '#5cc3dc',
    // beach, road
    '#e7d39a': '#f3e3bd', '#d9c07f': '#dcc08a',
    '#9c7b4f': '#a08a66', '#8d6d44': '#8a7553', '#e2cfa4': '#cdb88f', '#cdb084': '#bba57d', '#c2a170': '#b19a72', '#a88555': '#98825f', '#7a5e3a': '#6f5d42',
    // dry olive trees, red rock
    '#4f9e48': '#7f9a48', '#2f7d3b': '#5f8a3c', '#22612d': '#46692b',
    '#fbfaf4': '#f0b47e', '#e4dbc0': '#dd8f58', '#c8bb98': '#c06f3c', '#9b8c6a': '#a2582e', '#7d6f51': '#7f4123',
  },
  snow: {
    '#7db446': '#e9eff4', '#93c95a': '#f7fafc', '#6aa03b': '#dce5ec', '#4e8a2c': '#b9c7d3', '#5f9a35': '#cbd6df',
    '#f6e27a': '#ffffff', '#c9762e': '#c9d6e2',
    '#4a98e0': '#4d93c4', '#2b78c8': '#356f9c', '#6cb6ec': '#8cc3e6',
    // icy bank, grey road
    '#e7d39a': '#d3dde6', '#d9c07f': '#b8c6d2',
    '#9c7b4f': '#8f8981', '#8d6d44': '#7f7a72', '#e2cfa4': '#d4d0c9', '#cdb084': '#bfbab2', '#c2a170': '#b2ada4', '#a88555': '#9d978d', '#7a5e3a': '#6a655d',
    // dark pines, blue-grey rock
    '#2d7a3a': '#2b5e45', '#1f5f2c': '#1d4532',
    '#e4dbc0': '#c9d0da', '#c8bb98': '#a7afbc', '#9b8c6a': '#8f98a6', '#7d6f51': '#666e7b',
  },
};

const imgs = new Map<string, HTMLImageElement>();
const base = () => import.meta.env.BASE_URL + 'assets/';

function load(key: string, src: string) {
  return new Promise<void>(done => {
    const im = new Image();
    im.onload = () => { imgs.set(key, im); done() };
    im.onerror = () => done(); // missing file -> fallback drawing
    im.src = src;
  });
}

/** Call once before the game starts: loads the units and buildings. */
export function loadSprites(): Promise<void> {
  return Promise.all(PICTURES.map(n => load(n, base() + n + '.png'))).then(() => undefined);
}

const svgs = new Map<string, Promise<string | undefined>>();
const tileSets = new Map<Palette, Promise<void>>();
const ready = new Set<Palette>();

/** A tile's SVG text, fetched once however many palettes use it. */
function svgText(name: string) {
  let p = svgs.get(name);
  if (!p) {
    p = fetch(base() + name + '.svg').then(r => (r.ok ? r.text() : undefined)).catch(() => undefined);
    svgs.set(name, p);
  }
  return p;
}

/** Loads the map tiles in palette `pal`'s colours. Calling it again for the same palette shares the first call. */
export function loadTiles(pal: Palette): Promise<void> {
  let p = tileSets.get(pal);
  if (!p) {
    const swaps = RECOLOR[pal] ?? {};
    p = Promise.all(TILES.map(async n => {
      const svg = await svgText(n);
      if (svg === undefined) return; // missing: this palette's maps keep the old drawing
      const out = svg.replace(/#[0-9a-f]{6}\b/gi, c => swaps[c.toLowerCase()] ?? c);
      await load(`${pal}/${n}`, URL.createObjectURL(new Blob([out], { type: 'image/svg+xml' })));
    })).then(() => { ready.add(pal) });
    tileSets.set(pal, p);
  }
  return p;
}

/** True once loadTiles(pal) has finished. */
export function tilesLoaded(pal: Palette) {
  return ready.has(pal);
}

export function sprite(name: string): HTMLImageElement | undefined {
  return imgs.get(name);
}

/** Team 0 is blue (Azure), team 1 is red (Ember). */
export function unitSprite(type: UnitType, team: Team) {
  return imgs.get(`units/${type}_${team === 0 ? 'blue' : 'red'}`);
}

const SIDES = [['n', 0, -1], ['e', 1, 0], ['s', 0, 1], ['w', -1, 0]] as const;

/**
 * Which sides of (x,y) pass test(), as 'nesw' letters ('none' if no side).
 * Off the map counts as the same as the tile itself, so roads and rivers run off the edge.
 */
export function sideKey(map: string[], x: number, y: number, test: (t: string) => boolean) {
  let k = '';
  for (const [c, dx, dy] of SIDES) {
    const row = map[y + dy];
    const t = row === undefined || row[x + dx] === undefined ? map[y][x] : row[x + dx];
    if (test(t)) k += c;
  }
  return k || 'none';
}

const isWater = (t: string) => t === '~' || t === 'b';
const isRoad = (t: string) => t === '=' || t === 'b';

/**
 * Which road piece (x,y) needs, as 'nesw' letters. Off the map counts as road where the road runs straight on
 * over the edge. A road two squares wide is drawn as two roads side by side: joining the pair across would
 * draw a ladder of crossroads with grass between the rungs.
 */
export function roadKey(map: string[], x: number, y: number) {
  const road = (a: number, b: number) => isRoad(map[b]?.[a] ?? '');
  const on = (a: number, b: number) => map[b]?.[a] !== undefined;
  // the square runs across direction dx,dy: it has road on a side square to that direction
  const across = (a: number, b: number, dx: number, dy: number) => road(a + dy, b + dx) || road(a - dy, b - dx);
  let k = '';
  for (const [c, dx, dy] of SIDES) {
    const nx = x + dx, ny = y + dy;
    if (!on(nx, ny)) { if (road(x - dx, y - dy)) k += c; continue }
    if (!road(nx, ny)) continue;
    const sideBySide = across(x, y, dx, dy) && across(nx, ny, dx, dy) && !road(x - dx, y - dy) && !road(nx + dx, ny + dy);
    if (!sideBySide) k += c;
  }
  return k || 'none';
}

/**
 * Draws the deck of the bridge at x,y from its image, over whatever is there: the piece that runs the way the road does.
 * The image is clear but for the planks, so the water shows either side. Returns false if the image was missing.
 */
export function drawBridgeDeck(g: CanvasRenderingContext2D, map: string[], x: number, y: number, T: number, pal: Palette) {
  const im = imgs.get(`${pal}/${isRoad(map[y][x - 1] ?? '') || isRoad(map[y][x + 1] ?? '') ? 'tiles/bridge_deck_ew' : 'tiles/bridge_deck_ns'}`);
  if (im) g.drawImage(im, x * T, y * T, T, T);
  return !!im;
}

/** Draws one terrain tile from images, in the colours of palette `pal`. Returns false if an image was missing. */
export function drawTerrainTile(g: CanvasRenderingContext2D, map: string[], x: number, y: number, T: number, pal: Palette) {
  const t = map[y][x], X = x * T, Y = y * T, v = (x * 7 + y * 13) % 4;
  const put = (n: string) => { const im = imgs.get(`${pal}/${n}`); if (im) g.drawImage(im, X, Y, T, T); return !!im };

  if (isWater(t)) {
    const land = sideKey(map, x, y, s => !isWater(s));
    let ok = put(land === 'none' ? `tiles/sea_${v % 3}` : `tiles/shore/shore_${land}`);
    // small sandy corner where land touches only diagonally
    for (const [c, dx, dy] of [['ne', 1, -1], ['se', 1, 1], ['sw', -1, 1], ['nw', -1, -1]] as const) {
      const d = map[y + dy]?.[x + dx], a = map[y]?.[x + dx], b = map[y + dy]?.[x];
      if (d !== undefined && !isWater(d) && (a === undefined || isWater(a)) && (b === undefined || isWater(b))) put(`tiles/shore/corner_${c}`);
    }
    if (t === 'b') ok = drawBridgeDeck(g, map, x, y, T, pal) && ok;
    return ok;
  }
  if (t === '=') return put(`tiles/road/road_${roadKey(map, x, y)}`);
  if (t === 'f') return put(pal === 'pine' || pal === 'snow' ? 'tiles/forest_pine' : `tiles/forest_${v % 2}`);
  if (t === 'M') return put(`tiles/mountain_${v % 2}`);
  return put(`tiles/grass_${v}`);
}
