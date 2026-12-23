"""Generates an original cartoon top-down art set for Ridgeline Command.
Every asset is a 64x64 SVG; PNGs are rendered at 128x128 (crisp at 48-64 px tiles)."""
import math, os, random, sys
import cairosvg

OUT = sys.argv[1]
OL = '#231c14'  # outline colour
O = f'stroke="{OL}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"'
O2 = f'stroke="{OL}" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round"'

TEAMS = {
    'red':  dict(main='#d9432b', light='#f47c5c', dark='#8f2615', glow='#ffd3bf'),
    'blue': dict(main='#2f74cf', light='#62a4f0', dark='#183f7e', glow='#cfe5ff'),
    'neutral': dict(main='#9b9a90', light='#cfcdc2', dark='#5f5e56', glow='#f4f2ea'),
}
G = dict(base='#7db446', light='#93c95a', dark='#6aa03b', tuft='#4e8a2c', flower='#f6e27a')
manifest = []


def svg(body, defs=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">'
            f'<defs>{defs}</defs>{body}</svg>')


def lin(id, c1, c2, vertical=True):
    x2, y2 = ('0', '1') if vertical else ('1', '0')
    return (f'<linearGradient id="{id}" x1="0" y1="0" x2="{x2}" y2="{y2}">'
            f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient>')


def rad(id, c1, c2, cx=.35, cy=.3):
    return (f'<radialGradient id="{id}" cx="{cx}" cy="{cy}" r=".8">'
            f'<stop offset="0" stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></radialGradient>')


def save(folder, name, content):
    d = os.path.join(OUT, folder)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, name + '.svg'), 'w') as f:
        f.write(content)
    cairosvg.svg2png(bytestring=content.encode(), write_to=os.path.join(d, name + '.png'),
                     output_width=128, output_height=128)
    manifest.append(f'{folder}/{name}')


# ---------------------------------------------------------------- ground
def grass(seed, n=1.0):
    r = random.Random(seed)
    s = [f'<rect width="64" height="64" fill="{G["base"]}"/>']
    for _ in range(int(7 * n)):
        x, y = r.uniform(8, 56), r.uniform(8, 56)
        c = r.choice([G['light'], G['light'], G['dark']])
        s.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r.uniform(3, 7):.1f}" ry="{r.uniform(2, 4):.1f}" fill="{c}" opacity=".8"/>')
    for _ in range(int(6 * n)):
        x, y = r.uniform(5, 59), r.uniform(6, 58)
        s.append(f'<path d="M{x-2:.1f} {y-3:.1f}L{x:.1f} {y+1:.1f}L{x+2:.1f} {y-3:.1f}" fill="none" stroke="{G["tuft"]}" stroke-width="1.2" stroke-linecap="round"/>')
    for _ in range(r.randint(0, 2)):
        x, y = r.uniform(6, 58), r.uniform(6, 58)
        s.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="1.3" fill="{G["flower"]}"/><circle cx="{x:.1f}" cy="{y:.1f}" r=".5" fill="#c9762e"/>')
    return ''.join(s)


ARMS = {'n': (32, 0), 'e': (64, 32), 's': (32, 64), 'w': (0, 32)}
ORDER = 'nesw'


def arm_paths(arms):
    """Centre-line paths (and sampled points) for a set of connected sides."""
    arms = [a for a in ORDER if a in arms]
    if len(arms) == 2 and ORDER.index(arms[1]) - ORDER.index(arms[0]) in (1, 3):
        (x1, y1), (x2, y2) = ARMS[arms[0]], ARMS[arms[1]]
        d = [f'M{x1} {y1}Q32 32 {x2} {y2}']
        pts = [((1-t)**2*x1 + 2*(1-t)*t*32 + t*t*x2, (1-t)**2*y1 + 2*(1-t)*t*32 + t*t*y2) for t in [i/40 for i in range(41)]]
        return d, pts
    if not arms:
        return ['M32 32L32 32'], [(32, 32)]
    d, pts = [], []
    for a in arms:
        x, y = ARMS[a]
        d.append(f'M{x} {y}L32 32')
        pts += [(x + (32-x)*i/30, y + (32-y)*i/30) for i in range(31)]
    return d, pts


def strokes(ds, color, width, extra=''):
    return ''.join(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round" {extra}/>' for d in ds)


def near(pts, x, y, lim):
    return min((x-px)**2 + (y-py)**2 for px, py in pts) < lim*lim


def road(arms, seed):
    ds, pts = arm_paths(arms)
    r = random.Random(seed)
    s = grass(seed)
    s += strokes(ds, '#000', 32, 'opacity=".12"')
    s += strokes(ds, '#7a5e3a', 29)
    s += strokes(ds, '#a88555', 26) + strokes(ds, '#c2a170', 20) + strokes(ds, '#cdb084', 9)
    for _ in range(60):
        x, y = r.uniform(0, 64), r.uniform(0, 64)
        if near(pts, x, y, 11):
            s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r.uniform(.6,1.3):.1f}" fill="{r.choice(["#8d6d44","#e2cfa4","#9c7b4f"])}"/>'
    # grass tufts creeping over the road edges
    for _ in range(14):
        x, y = r.uniform(2, 62), r.uniform(2, 62)
        if near(pts, x, y, 15) and not near(pts, x, y, 12):
            s += f'<path d="M{x-2:.1f} {y-2:.1f}L{x:.1f} {y+1.5:.1f}L{x+2:.1f} {y-2:.1f}" fill="none" stroke="#5f9a35" stroke-width="1.4" stroke-linecap="round"/>'
    return svg(s)


def river_layers(ds, pts, r):
    s = strokes(ds, '#5a4529', 36) + strokes(ds, '#8d7347', 33) + strokes(ds, '#cdb37f', 29)
    s += strokes(ds, '#2a6fb8', 24) + strokes(ds, '#3d8bd6', 19) + strokes(ds, '#58a6ea', 8, 'opacity=".55"')
    for _ in range(40):
        x, y = r.uniform(0, 64), r.uniform(0, 64)
        if near(pts, x, y, 6) and r.random() < .35:
            s += f'<path d="M{x-2.5:.1f} {y:.1f}q2.5 -2 5 0" fill="none" stroke="#e6f6ff" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>'
    for _ in range(30):  # pebbles on banks
        x, y = r.uniform(0, 64), r.uniform(0, 64)
        if near(pts, x, y, 17.5) and not near(pts, x, y, 15):
            s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r.uniform(.8,1.6):.1f}" fill="{r.choice(["#6f6a5e","#9a9384","#c9c2ae"])}" {O2}/>'
    return s


def river(arms, seed):
    ds, pts = arm_paths(arms)
    return svg(grass(seed) + river_layers(ds, pts, random.Random(seed)))


def bridge(dir_, seed):
    """dir_ = 'ew' road crossing a north-south river, or 'ns'."""
    ds, pts = arm_paths('ns')
    s = grass(seed) + river_layers(ds, pts, random.Random(seed))
    deck = '<rect x="-2" y="20" width="68" height="24" fill="#000" opacity=".22" transform="translate(0 3)"/>'
    deck += f'<rect x="-2" y="20" width="68" height="24" fill="#a47a4a" {O}/>'
    for i in range(0, 64, 6):
        deck += f'<line x1="{i+3}" y1="21" x2="{i+3}" y2="43" stroke="#7a5532" stroke-width="1"/>'
        deck += f'<line x1="{i}" y1="22" x2="{i+2}" y2="22" stroke="#d0a774" stroke-width="1"/>'
    for y in (19, 45):
        deck += f'<rect x="-2" y="{y-2}" width="68" height="4" rx="2" fill="#6e6b62" {O2}/>'
        for x in (14, 32, 50):
            deck += f'<rect x="{x-2.5}" y="{y-3.5}" width="5" height="7" rx="1.5" fill="#9b978a" {O2}/>'
    if dir_ == 'ns':
        deck = f'<g transform="rotate(90 32 32)">{deck}</g>'
        s = grass(seed) + f'<g transform="rotate(90 32 32)">{river_layers(ds, pts, random.Random(seed))}</g>'
    return svg(s + deck)


def bridge_deck(dir_):
    """Transparent overlay: bridge deck to lay over any water tile."""
    deck = '<rect x="-2" y="20" width="68" height="24" fill="#000" opacity=".22" transform="translate(0 3)"/>'
    deck += f'<rect x="-2" y="20" width="68" height="24" fill="#a47a4a" {O}/>'
    for i in range(0, 64, 6):
        deck += f'<line x1="{i+3}" y1="21" x2="{i+3}" y2="43" stroke="#7a5532" stroke-width="1"/>'
        deck += f'<line x1="{i}" y1="22" x2="{i+2}" y2="22" stroke="#d0a774" stroke-width="1"/>'
    for y in (19, 45):
        deck += f'<rect x="-2" y="{y-2}" width="68" height="4" rx="2" fill="#6e6b62" {O2}/>'
        for x in (14, 32, 50):
            deck += f'<rect x="{x-2.5}" y="{y-3.5}" width="5" height="7" rx="1.5" fill="#9b978a" {O2}/>'
    if dir_ == 'ns':
        deck = f'<g transform="rotate(90 32 32)">{deck}</g>'
    return svg(deck)


def water_texture(seed, n=1.0):
    r = random.Random(seed)
    s = ''
    for _ in range(int(5*n)):
        x, y = r.uniform(8, 56), r.uniform(8, 56)
        s += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{r.uniform(5,9):.1f}" ry="{r.uniform(2,4):.1f}" fill="#4a98e0" opacity=".7"/>'
    for _ in range(int(5*n)):
        x, y = r.uniform(8, 56), r.uniform(8, 56)
        s += f'<path d="M{x-4:.1f} {y:.1f}q2 -2.5 4 0t4 0" fill="none" stroke="#e8f6ff" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>'
    return s


DEEP = '#2b78c8'


def sea(seed):
    return svg(f'<rect width="64" height="64" fill="{DEEP}"/>' + water_texture(seed))


def shore(land, seed):
    """land = sides that touch land (subset of 'nesw')."""
    def box(inset, rx):
        L = inset if 'w' in land else -40
        T = inset if 'n' in land else -40
        R = 64 - inset if 'e' in land else 104
        B = 64 - inset if 's' in land else 104
        return f'x="{L}" y="{T}" width="{R-L}" height="{B-T}" rx="{rx}"'
    r = random.Random(seed)
    s = grass(seed, .7)
    s += f'<rect {box(9, 15)} fill="#000" opacity=".12"/>'
    s += f'<rect {box(10, 14)} fill="#e7d39a"/>'
    s += f'<rect {box(14, 10)} fill="#d9c07f"/>'
    s += f'<rect {box(17, 7)} fill="#eaf7ff"/>'
    s += f'<rect {box(19, 5)} fill="#6cb6ec"/>'
    s += f'<rect {box(23, 2)} fill="{DEEP}"/>'
    inner = f'<clipPath id="w"><rect {box(24, 1)}/></clipPath>'
    s += f'<g clip-path="url(#w)">{water_texture(seed, .6)}</g>'
    return inner, s


def shore_tile(land, seed):
    defs, body = shore(land, seed)
    return svg(body, defs)


def shore_corner(corner):
    """Transparent overlay: land poking into a water tile at one diagonal corner."""
    cx, cy = {'ne': (64, 0), 'se': (64, 64), 'sw': (0, 64), 'nw': (0, 0)}[corner]
    s = f'<circle cx="{cx}" cy="{cy}" r="23" fill="#6cb6ec"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="19" fill="#eaf7ff"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="17" fill="#d9c07f"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="14" fill="#e7d39a"/>'
    s += f'<circle cx="{cx}" cy="{cy}" r="10" fill="{G["base"]}"/>'
    return svg(s)


# ---------------------------------------------------------------- features
def mountain(seed, big=True):
    r = random.Random(seed)
    s = grass(seed, .6)
    def peak(x, base, w, h, k):
        top = (x + r.uniform(-2, 2), base - h)
        L, R = (x - w/2, base), (x + w/2, base)
        mid = (x + w*.08, base - h*.35)
        p = f'<path d="M{L[0]:.1f} {L[1]:.1f}L{top[0]:.1f} {top[1]:.1f}L{R[0]:.1f} {R[1]:.1f}Z" fill="#c8bb98" {O}/>'
        p += f'<path d="M{top[0]:.1f} {top[1]:.1f}L{R[0]-1:.1f} {R[1]-.8:.1f}L{mid[0]:.1f} {base-.8:.1f}Z" fill="#9b8c6a"/>'
        p += f'<path d="M{top[0]:.1f} {top[1]:.1f}L{L[0]+w*.2:.1f} {base-h*.45:.1f}L{x-w*.05:.1f} {base-h*.55:.1f}Z" fill="#e4dbc0"/>'
        # snow cap
        sx = h*.28
        p += f'<path d="M{top[0]:.1f} {top[1]:.1f}L{top[0]-sx*.75:.1f} {top[1]+sx:.1f}l3 -2l2 3l3 -3l{sx*.75-2:.1f} {1.5:.1f}Z" fill="#fbfaf4" {O2}/>'
        p += f'<path d="M{L[0]:.1f} {L[1]:.1f}L{top[0]:.1f} {top[1]:.1f}L{R[0]:.1f} {R[1]:.1f}" fill="none" {O}/>'
        for _ in range(3):
            yy = base - r.uniform(.1, .5)*h
            xx = x + r.uniform(-.15, .25)*w
            p += f'<path d="M{xx:.1f} {yy:.1f}l3 -2" stroke="#7d6f51" stroke-width="1" stroke-linecap="round"/>'
        return p
    s += '<ellipse cx="33" cy="56" rx="27" ry="6" fill="#000" opacity=".18"/>'
    if big:
        s += peak(46, 56, 26, 30, 0) + peak(18, 57, 26, 28, 1) + peak(31, 57, 34, 46, 2)
    else:
        s += peak(32, 56, 40, 34, 0)
    return svg(s)


def hills(seed):
    s = grass(seed, .6)
    for cx, cy, rx, ry in [(22, 40, 16, 11), (42, 34, 18, 13), (34, 50, 14, 8)]:
        s += f'<ellipse cx="{cx}" cy="{cy+3}" rx="{rx}" ry="{ry}" fill="#000" opacity=".15"/>'
        s += f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="url(#h)" {O}/>'
        s += f'<path d="M{cx-rx*.6} {cy-ry*.3}q{rx*.4} {-ry*.6} {rx*.9} {-ry*.4}" fill="none" stroke="#b6df7a" stroke-width="2" stroke-linecap="round"/>'
    return svg(s, rad('h', '#9fd062', '#5f9a35'))


def tree(x, y, s=1.0, pine=False):
    if pine:
        out = f'<ellipse cx="{x+2*s}" cy="{y+1*s}" rx="{8*s}" ry="{3*s}" fill="#000" opacity=".2"/>'
        out += f'<rect x="{x-1.3*s}" y="{y-4*s}" width="{2.6*s}" height="{5*s}" fill="#6b4a2b" {O2}/>'
        for i, (w, h) in enumerate([(9, 9), (7.5, 9), (5.5, 8)]):
            yy = y - 3*s - i*6*s
            out += f'<path d="M{x-w*s} {yy}L{x} {yy-h*s*1.4}L{x+w*s} {yy}Z" fill="#2d7a3a" {O2}/>'
            out += f'<path d="M{x} {yy-h*s*1.4}L{x+w*s} {yy}L{x+1*s} {yy}Z" fill="#1f5f2c"/>'
        return out
    out = f'<ellipse cx="{x+2*s}" cy="{y+1.5*s}" rx="{9*s}" ry="{3.5*s}" fill="#000" opacity=".22"/>'
    out += f'<rect x="{x-1.5*s}" y="{y-5*s}" width="{3*s}" height="{6*s}" fill="#6b4a2b" {O2}/>'
    blobs = [(-4, -9, 5.5), (4, -9, 5.5), (0, -14, 6.5), (-5, -14, 4.5), (5, -14, 4.5)]
    path = ''.join(f'<circle cx="{x+dx*s:.1f}" cy="{y+dy*s:.1f}" r="{rr*s:.1f}"/>' for dx, dy, rr in blobs)
    out += f'<g fill="#2f7d3b" {O}>{path}</g><g fill="#2f7d3b">{path}</g>'
    out += f'<circle cx="{x-2*s:.1f}" cy="{y-16*s:.1f}" r="{3*s:.1f}" fill="#4f9e48"/>'
    out += f'<circle cx="{x-5.5*s:.1f}" cy="{y-11*s:.1f}" r="{2*s:.1f}" fill="#4f9e48"/>'
    out += f'<circle cx="{x+4*s:.1f}" cy="{y-8*s:.1f}" r="{2.8*s:.1f}" fill="#22612d" opacity=".8"/>'
    return out


def forest(seed, pine=False):
    r = random.Random(seed)
    s = grass(seed, .5)
    spots = [(18, 30), (44, 28), (30, 44), (14, 56), (50, 54), (32, 22)]
    r.shuffle(spots)
    for x, y in sorted(spots[:5], key=lambda p: p[1]):
        s += tree(x + r.uniform(-2, 2), y + r.uniform(-2, 2), r.uniform(.85, 1.05), pine)
    return svg(s)


# ---------------------------------------------------------------- units
def shadow(cx, cy, rx, ry=4):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000" opacity=".25"/>'


def team_defs(t):
    c = TEAMS[t]
    return lin('tm', c['light'], c['dark']) + lin('tmh', c['light'], c['main']) + rad('tr', c['light'], c['dark'])


def soldier(x, y, s, t, weapon):
    c = TEAMS[t]
    g = f'<g transform="translate({x} {y}) scale({s})">'
    g += shadow(0, 15, 9, 3)
    # legs and boots
    g += f'<path d="M-5 4L-6 13M3 4L5 13" stroke="{OL}" stroke-width="6" stroke-linecap="round"/>'
    g += f'<path d="M-5 4L-6 13M3 4L5 13" stroke="#4d5636" stroke-width="3.6" stroke-linecap="round"/>'
    g += f'<path d="M-9 14h5M3 14h6" stroke="#2a2420" stroke-width="3" stroke-linecap="round"/>'
    if weapon == 'bazooka':  # tube behind the body
        g += f'<g transform="rotate(-10)"><rect x="-18" y="-13" width="34" height="7" rx="3" fill="#5a6a3a" {O}/>'
        g += f'<rect x="-19" y="-13.5" width="4" height="8" rx="1" fill="#3a3a32" {O2}/><rect x="13" y="-14" width="5" height="9" rx="1.5" fill="#3e4a28" {O2}/>'
        g += f'<path d="M18 -12.5l5 3l-5 3z" fill="#d6d2bd" {O2}/></g>'
    # body
    g += f'<rect x="-8" y="-8" width="15" height="14" rx="5" fill="url(#tm)" {O}/>'
    g += f'<rect x="-8" y="1" width="15" height="2.5" fill="#3b3326"/>'
    g += f'<rect x="-6.5" y="-6" width="5" height="2" rx="1" fill="{c["glow"]}" opacity=".6"/>'
    if weapon == 'smg':
        g += f'<rect x="1" y="-3" width="15" height="4" rx="1" fill="#2d2d2d" {O2}/><rect x="6" y="0" width="3" height="6" fill="#2d2d2d" {O2}/>'
        g += f'<rect x="14" y="-2.4" width="5" height="2" fill="#555"/>'
        g += f'<circle cx="2" cy="-1" r="2.8" fill="#e8bf93" {O2}/>'
    else:
        g += f'<circle cx="3" cy="-5" r="2.8" fill="#e8bf93" {O2}/>'
    # head + helmet
    g += f'<circle cx="0" cy="-13" r="5.6" fill="#ecc49a" {O}/>'
    g += f'<circle cx="2.8" cy="-12.5" r=".9" fill="{OL}"/>'
    g += f'<path d="M-7.5 -13.5A7.2 7.2 0 0 1 7 -13.5Z" fill="url(#tr)" {O}/>'
    g += f'<path d="M-8.5 -13.5h17" stroke="{OL}" stroke-width="3" stroke-linecap="round"/><path d="M-8.5 -13.5h17" stroke="{c["dark"]}" stroke-width="1.5" stroke-linecap="round"/>'
    g += f'<path d="M-4 -18q2 -1.5 4 -1" stroke="{c["glow"]}" stroke-width="1.3" fill="none" stroke-linecap="round"/>'
    return g + '</g>'


def unit_rifle(t):
    return svg(soldier(24, 34, .95, t, 'smg') + soldier(38, 44, 1.1, t, 'smg'), team_defs(t))


def unit_bazooka(t):
    return svg(soldier(24, 33, .95, t, 'bazooka') + soldier(38, 44, 1.1, t, 'bazooka'), team_defs(t))


def unit_tank(t):
    c = TEAMS[t]
    s = shadow(32, 54, 27, 5)
    s += f'<rect x="5" y="38" width="52" height="15" rx="7.5" fill="#34332f" {O}/>'
    for x in range(12, 56, 6):
        s += f'<line x1="{x}" y1="39" x2="{x}" y2="52" stroke="#4c4b45" stroke-width="1.5"/>'
    for x in (14, 24, 34, 44):
        s += f'<circle cx="{x+2}" cy="45.5" r="4" fill="#7b7a70" {O2}/><circle cx="{x+2}" cy="45.5" r="1.4" fill="#3b3a35"/>'
    s += f'<path d="M6 39L11 28H52L58 39Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M12 30H51" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    s += f'<rect x="8" y="36" width="48" height="3" fill="{c["dark"]}"/>'
    s += f'<rect x="44" y="18" width="17" height="5" rx="1" fill="#3b3b37" {O}/><rect x="57" y="16.5" width="6" height="8" rx="1.5" fill="#2b2b28" {O2}/>'
    s += f'<path d="M18 28C18 18 22 14 33 14C43 14 47 18 47 28Z" fill="url(#tr)" {O}/>'
    s += f'<ellipse cx="28" cy="15.5" rx="5" ry="2" fill="{c["dark"]}" {O2}/>'
    s += f'<path d="M22 22q3 -5 9 -6" stroke="{c["glow"]}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>'
    s += f'<circle cx="17" cy="33" r="3" fill="{c["glow"]}" {O2}/><circle cx="17" cy="33" r="1.2" fill="{c["main"]}"/>'
    return svg(s, team_defs(t))


def unit_heavytank(t):
    """Heavy tank: bulkier than the battle tank. Taller tracks with five road wheels behind armour skirts, a slab-sided
    hull, a big boxy turret with bolted plates, and a long thick gun with a muzzle brake."""
    c = TEAMS[t]
    s = shadow(32, 57, 30, 5)
    # tracks: taller and longer than the battle tank's
    s += f'<rect x="2" y="38" width="58" height="18" rx="9" fill="#34332f" {O}/>'
    for x in range(8, 58, 5):
        s += f'<line x1="{x}" y1="39" x2="{x}" y2="55" stroke="#4c4b45" stroke-width="1.5"/>'
    for x in (10, 20, 30, 40, 50):
        s += f'<circle cx="{x+1}" cy="48.5" r="4.6" fill="#7b7a70" {O2}/><circle cx="{x+1}" cy="48.5" r="1.6" fill="#3b3a35"/>'
    # armour skirt over the top of the tracks
    s += f'<path d="M3 37H59L57 45H5Z" fill="{c["dark"]}" {O}/>'
    for x in (9, 19, 29, 39, 49):
        s += f'<circle cx="{x+1}" cy="41" r="1" fill="{c["glow"]}" opacity=".7"/>'
    # hull: a slab-sided box, wider and taller than the battle tank's
    s += f'<path d="M3 37L8 25H54L61 37Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M9 27H53" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    # twin exhausts at the back
    s += f'<rect x="4" y="21" width="4" height="7" rx="1" fill="#3b3b37" {O2}/><rect x="9" y="22" width="4" height="6" rx="1" fill="#3b3b37" {O2}/>'
    # long thick gun with a muzzle brake
    s += f'<rect x="40" y="15" width="19" height="7" rx="1.5" fill="#3b3b37" {O}/>'
    s += f'<rect x="56" y="13" width="7" height="11" rx="1.5" fill="#2b2b28" {O2}/>'
    s += f'<path d="M59.5 13V24" stroke="#4c4b45" stroke-width="1.2"/>'
    s += f'<rect x="38" y="14" width="6" height="9" rx="1" fill="{c["dark"]}" {O2}/>'
    # big boxy turret with bolted plates
    s += f'<path d="M13 26L15 12Q16 9 20 9H38Q42 9 43 12L45 26Z" fill="url(#tr)" {O}/>'
    s += f'<path d="M17 25L18.5 14H40" stroke="{c["dark"]}" stroke-width="1.2" fill="none" opacity=".7"/>'
    for x, y in ((17, 22), (41, 22), (20, 12), (38, 12)):
        s += f'<circle cx="{x}" cy="{y}" r="1.1" fill="{c["dark"]}"/>'
    s += f'<path d="M20 19q3 -6 10 -7" stroke="{c["glow"]}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".7"/>'
    # commander's hatch and a stubby machine gun on top
    s += f'<rect x="23" y="5.5" width="10" height="4.5" rx="2" fill="{c["dark"]}" {O2}/>'
    s += f'<path d="M31 7H39" stroke="#2b2b28" stroke-width="1.8" stroke-linecap="round"/>'
    # team badge
    s += f'<circle cx="14" cy="31.5" r="3.2" fill="{c["glow"]}" {O2}/><circle cx="14" cy="31.5" r="1.3" fill="{c["main"]}"/>'
    return svg(s, team_defs(t))


def unit_car(t):
    c = TEAMS[t]
    s = shadow(32, 55, 26, 4.5)
    s += f'<g transform="rotate(-28 36 22)"><rect x="34" y="17" width="22" height="3" fill="#2e2e2b" {O2}/><rect x="34" y="22" width="22" height="3" fill="#2e2e2b" {O2}/></g>'
    s += f'<path d="M25 26V18Q25 15 29 15H36Q40 15 40 19V26Z" fill="url(#tr)" {O}/>'
    s += f'<path d="M5 46L7 33L16 26H46L57 35L59 46Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M17 29H44" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    s += f'<path d="M45 29L52 35H44Z" fill="#9fd2f2" {O2}/>'
    s += f'<rect x="20" y="33" width="10" height="3" rx="1.5" fill="{OL}"/>'
    s += f'<rect x="56" y="38" width="4" height="3" rx="1" fill="#ffe27a" {O2}/>'
    for x in (17, 47):
        s += f'<circle cx="{x}" cy="47" r="7.5" fill="#2a2926" {O}/><circle cx="{x}" cy="47" r="3.4" fill="#8b8a80" {O2}/><circle cx="{x}" cy="47" r="1.2" fill="#3b3a35"/>'
    return svg(s, team_defs(t))


def unit_artillery(t):
    """Rocket artillery: a truck with a pod of rockets on its bed, tilted up toward the front."""
    c = TEAMS[t]
    s = shadow(32, 55, 27, 4.5)
    s += f'<path d="M20 38L24 28" stroke="{OL}" stroke-width="4" stroke-linecap="round"/><path d="M20 38L24 28" stroke="#4c4b45" stroke-width="2" stroke-linecap="round"/>'
    s += '<g transform="rotate(-22 22 30)">'
    for y in (20, 25.5, 31):  # rocket noses poking out of the pod
        s += f'<path d="M38 {y}h7l4 2.2l-4 2.2h-7z" fill="#e9e4d0" {O2}/><path d="M46.2 {y + .7}l2.6 1.5l-2.6 1.5z" fill="#d94a2b"/>'
    s += f'<rect x="4" y="18" width="38" height="18" rx="3" fill="url(#tr)" {O}/>'
    for y in (23.5, 29):
        s += f'<path d="M7 {y}H39" stroke="{c["dark"]}" stroke-width="1.4" stroke-linecap="round"/>'
    s += f'<path d="M8 20.6H30" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    s += '</g>'
    s += f'<path d="M4 46V38H44V46Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M42 46V29Q42 26 45 26H52Q56 26 58 31L60 37V46Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M46 29H52L55.5 35H46Z" fill="#9fd2f2" {O2}/>'
    s += f'<rect x="57" y="39" width="4" height="3" rx="1" fill="#ffe27a" {O2}/>'
    s += f'<rect x="6" y="41" width="35" height="2.5" fill="{c["dark"]}"/>'
    for x in (13, 27, 49):
        s += f'<circle cx="{x}" cy="48" r="6.5" fill="#2a2926" {O}/><circle cx="{x}" cy="48" r="2.9" fill="#8b8a80" {O2}/><circle cx="{x}" cy="48" r="1.1" fill="#3b3a35"/>'
    return svg(s, team_defs(t))


def plane(body, scale=1.0):
    return f'<g transform="translate(32 30) scale({scale}) translate(-32 -30)">{body}</g>'


def fighter_shape(fill, wing, glass, outline=True, extra=True):
    o = O if outline else ''
    s = f'<path d="M30 28L20 5H14L22 28ZM30 32L20 55H14L22 32Z" fill="{wing}" {o}/>'
    s += f'<path d="M12 28L6 17H2L6 29ZM12 32L6 43H2L6 31Z" fill="{wing}" {o}/>'
    s += f'<path d="M4 30Q4 25 14 25H46Q60 26 62 30Q60 34 46 35H14Q4 35 4 30Z" fill="{fill}" {o}/>'
    if extra:
        s += f'<ellipse cx="45" cy="30" rx="7" ry="3" fill="{glass}" {O2}/><path d="M42 29h5" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>'
        s += f'<path d="M10 27.5H40" stroke="#fff" stroke-width="1.3" opacity=".45" stroke-linecap="round"/>'
    return s


def unit_fighter(t):
    c = TEAMS[t]
    s = f'<g transform="translate(5 12) scale(.85)" opacity=".25">{fighter_shape("#000", "#000", "#000", False, False)}</g>'
    body = fighter_shape('url(#tmh)', 'url(#tm)', '#a9dcff')
    body += f'<circle cx="18" cy="13" r="2.6" fill="{c["glow"]}" {O2}/><circle cx="18" cy="47" r="2.6" fill="{c["glow"]}" {O2}/>'
    return svg(s + plane(body, .95), team_defs(t))


def bomber_shape(fill, wing, glass, full=True):
    o = O if full else ''
    s = f'<path d="M36 26L30 2H22L24 26ZM36 34L30 58H22L24 34Z" fill="{wing}" {o}/>'
    s += f'<path d="M12 27L8 16H3L5 28ZM12 33L8 44H3L5 32Z" fill="{wing}" {o}/>'
    if full:
        for y in (10, 18, 42, 50):
            s += f'<rect x="28" y="{y-2.5}" width="12" height="5" rx="2.5" fill="#3d3c37" {O2}/>'
            s += f'<path d="M41 {y-6}v12" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>'
    s += f'<path d="M3 30Q3 24 14 24H48Q60 25 61 30Q60 35 48 36H14Q3 36 3 30Z" fill="{fill}" {o}/>'
    if full:
        s += f'<path d="M52 27.5Q58 28 59 30Q58 32 52 32.5Z" fill="{glass}" {O2}/>'
        s += f'<path d="M10 26.5H46" stroke="#fff" stroke-width="1.3" opacity=".45" stroke-linecap="round"/>'
        s += f'<rect x="18" y="28" width="6" height="4" rx="1" fill="#2a2926"/>'
    return s


def unit_bomber(t):
    c = TEAMS[t]
    s = f'<g transform="translate(6 12) scale(.85)" opacity=".25">{bomber_shape("#000", "#000", "#000", False)}</g>'
    body = bomber_shape('url(#tmh)', 'url(#tm)', '#a9dcff')
    body += f'<circle cx="26" cy="6" r="2.4" fill="{c["glow"]}" {O2}/><circle cx="26" cy="54" r="2.4" fill="{c["glow"]}" {O2}/>'
    return svg(s + plane(body, .95), team_defs(t))


# ---------------------------------------------------------------- boats
def wake(cx, y, w):
    """Water around a boat: a dark patch under the hull, a white bow wave and foam trailing off the stern."""
    s = f'<ellipse cx="{cx}" cy="{y + 1}" rx="{w + 2}" ry="4.5" fill="#0b3a66" opacity=".28"/>'
    s += f'<path d="M{cx - w} {y}Q{cx} {y + 6} {cx + w} {y - 1}" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'
    s += f'<path d="M{cx - w - 1} {y - 3}q-4 1 -3 4M{cx - w + 2} {y + 3}q-4 1 -6 3" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>'
    return s


def hull(t, x0, x1, deck, keel, rise=3):
    """A hull seen from the side, stern at x0 and a pointed bow at x1 that rises `rise` above the deck."""
    c = TEAMS[t]
    s = f'<path d="M{x0} {deck}H{x1 - 10}L{x1} {deck - rise}L{x1 - 8} {keel - 1}Q{(x0 + x1) / 2} {keel + 2} {x0 + 3} {keel}Z" fill="url(#tm)" {O}/>'
    s += f'<path d="M{x0 + 4} {keel - 3}H{x1 - 11}" stroke="{c["dark"]}" stroke-width="2.6" stroke-linecap="round"/>'
    s += f'<path d="M{x0 + 3} {deck + 2.5}H{x1 - 12}" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    return s


def cabin(x, y, w, h, slope=3):
    """A white deckhouse with a row of windows; the front leans back by `slope`."""
    s = f'<path d="M{x} {y + h}V{y + 2}Q{x} {y} {x + 2} {y}H{x + w - slope}L{x + w} {y + h}Z" fill="#ebe6d8" {O}/>'
    for wx in range(int(x + 3), int(x + w - slope - 3), 5):
        s += f'<rect x="{wx}" y="{y + 3}" width="3.4" height="3.6" rx=".8" fill="#5b8cb8" {O2}/>'
    return s


def mast(x, top, bottom, t):
    c = TEAMS[t]
    return (f'<path d="M{x} {bottom}V{top}" stroke="{OL}" stroke-width="2.6" stroke-linecap="round"/><path d="M{x} {bottom}V{top}" stroke="#d8d4c4" stroke-width="1.2" stroke-linecap="round"/>'
            f'<path d="M{x + .5} {top}L{x + 8} {top + 2.5}L{x + .5} {top + 5}Z" fill="{c["main"]}" {O2}/>')


def unit_gunboat(t):
    """Gunboat: a white wheelhouse amidships and a turret with a deck gun on the bow."""
    s = wake(32, 49, 27)
    s += hull(t, 5, 61, 34, 48)
    s += mast(24, 9, 22, t)
    s += cabin(16, 22, 20, 12)
    s += f'<g transform="rotate(-8 48 28.5)"><rect x="46" y="26.8" width="15" height="3.6" rx="1" fill="#3b3b37" {O}/><rect x="58.5" y="26" width="3.5" height="5.2" rx="1" fill="#2b2b28" {O2}/></g>'
    s += f'<path d="M39 34V30.5Q39 26.5 44 26.5H47Q51 26.5 51 30.5V34Z" fill="url(#tr)" {O}/>'
    s += f'<rect x="7" y="29.5" width="7.5" height="4.5" rx="2.2" fill="#f0a030" {O2}/>'
    for x in (12, 20, 28):
        s += f'<circle cx="{x}" cy="39.5" r="1.6" fill="#cfe5ff" {O2}/>'
    return svg(s, team_defs(t))


def unit_missileboat(t):
    """Missile boat: a long low hull with a box of missiles on the stern, tilted up toward the bow."""
    c = TEAMS[t]
    s = wake(32, 49, 28)
    s += f'<path d="M16 35L19 27" stroke="{OL}" stroke-width="4" stroke-linecap="round"/><path d="M16 35L19 27" stroke="#4c4b45" stroke-width="2" stroke-linecap="round"/>'
    s += '<g transform="rotate(-20 18 28)">'
    for y in (19.5, 25):  # missile noses poking out of the box
        s += f'<path d="M30 {y}h6l4 2.2l-4 2.2h-6z" fill="#e9e4d0" {O2}/><path d="M37.2 {y + .7}l2.6 1.5l-2.6 1.5z" fill="#d94a2b"/>'
    s += f'<rect x="4" y="17.5" width="29" height="13" rx="2.5" fill="url(#tr)" {O}/>'
    s += f'<path d="M7 24H30" stroke="{c["dark"]}" stroke-width="1.4" stroke-linecap="round"/>'
    s += f'<path d="M7 20H24" stroke="{c["glow"]}" stroke-width="1.5" opacity=".6" stroke-linecap="round"/>'
    s += '</g>'
    s += hull(t, 4, 62, 35, 48, 4)
    s += mast(40, 12, 25, t)
    s += cabin(33, 25, 16, 10, 4)
    return svg(s, team_defs(t))


def twin_guns(x, y, angle, t):
    """A small round mount with two long barrels pointing steeply up at `angle` degrees from straight ahead."""
    s = f'<g transform="rotate({-angle} {x} {y})">'
    for dy in (-2.2, 2.2):
        s += f'<path d="M{x} {y + dy}H{x + 16}" stroke="{OL}" stroke-width="3.4" stroke-linecap="round"/><path d="M{x} {y + dy}H{x + 16}" stroke="#4c4b45" stroke-width="1.6" stroke-linecap="round"/>'
    s += '</g>'
    s += f'<path d="M{x - 6} {y + 6}V{y + 2}Q{x - 6} {y - 2} {x - 1} {y - 2}H{x + 1}Q{x + 6} {y - 2} {x + 6} {y + 2}V{y + 6}Z" fill="url(#tr)" {O}/>'
    return s


def unit_flakboat(t):
    """Flak boat: twin anti-aircraft guns fore and aft, pointing at the sky, and a radar dish on the mast."""
    s = wake(32, 49, 27)
    s += hull(t, 5, 60, 34, 48)
    s += f'<path d="M29 21V8" stroke="{OL}" stroke-width="2.6" stroke-linecap="round"/><path d="M29 21V8" stroke="#d8d4c4" stroke-width="1.2" stroke-linecap="round"/>'
    s += f'<path d="M22.5 9.5Q29 3 35.5 9.5Q29 7 22.5 9.5Z" fill="#d8d4c4" {O2}/>'
    s += cabin(22, 21, 15, 13, 2)
    s += twin_guns(47, 28, 58, t)
    s += twin_guns(13, 28, 58, t)
    return svg(s, team_defs(t))

# ---------------------------------------------------------------- buildings
def flag(x, y, t, h=16):
    c = TEAMS[t]
    col = c['main'] if t != 'neutral' else '#f4f2ea'
    return (f'<path d="M{x} {y}V{y-h}" stroke="{OL}" stroke-width="2.6" stroke-linecap="round"/><path d="M{x} {y}V{y-h}" stroke="#d8d4c4" stroke-width="1.2" stroke-linecap="round"/>'
            f'<path d="M{x+.5} {y-h}Q{x+6} {y-h-2} {x+11} {y-h+1}L{x+10} {y-h+4}Q{x+6} {y-h+7} {x+.5} {y-h+6}Z" fill="{col}" {O2}/>')


def bdefs(t):
    c = TEAMS[t]
    return lin('rf', c['light'], c['dark']) + lin('wl', '#f1ece0', '#bdb6a3') + lin('wl2', '#d9d3c4', '#a29b88')


def windows(xs, y, w=4, h=5):
    return ''.join(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx=".8" fill="#5b8cb8" {O2}/><rect x="{x+.6}" y="{y+.6}" width="{w*.4:.1f}" height="{h*.4:.1f}" fill="#cfe8ff"/>' for x in xs)


def b_hq(t):
    c = TEAMS[t]
    s = '<ellipse cx="32" cy="56" rx="28" ry="5" fill="#000" opacity=".25"/>'
    s += f'<path d="M6 54V30H58V54Z" fill="url(#wl)" {O}/>'
    s += f'<path d="M3 31L10 23H54L61 31Z" fill="url(#rf)" {O}/>'
    s += windows([10, 17, 41, 48], 35) + windows([10, 17, 41, 48], 44)
    s += f'<path d="M21 54V18H43V54Z" fill="url(#wl2)" {O}/>'
    s += f'<path d="M19 19L32 7L45 19Z" fill="url(#rf)" {O}/>'
    s += f'<circle cx="32" cy="26" r="4.5" fill="{c["glow"]}" {O2}/><path d="M32 23.2l.9 1.9 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.2z" fill="{c["main"]}"/>'
    s += f'<path d="M27 54V42Q32 37 37 42V54Z" fill="#5a4630" {O2}/>'
    s += f'<rect x="19" y="53" width="26" height="3" fill="#a8a291" {O2}/>'
    return svg(s + flag(32, 8, t, 9), bdefs(t))


def b_factory(t):
    c = TEAMS[t]
    s = '<ellipse cx="32" cy="56" rx="28" ry="5" fill="#000" opacity=".25"/>'
    s += '<circle cx="53" cy="7" r="4" fill="#e6e3dc" opacity=".85"/><circle cx="57" cy="3" r="3" fill="#e6e3dc" opacity=".7"/>'
    s += f'<rect x="47" y="10" width="8" height="30" fill="#a4927e" {O}/><rect x="46" y="9" width="10" height="3" fill="#6b5a48" {O2}/>'
    s += f'<rect x="47" y="18" width="8" height="2.5" fill="{c["main"]}"/>'
    s += f'<path d="M5 54V30H52V54Z" fill="url(#wl)" {O}/>'
    s += f'<path d="M4 31L4 22L16 31L16 22L28 31L28 22L40 31L40 22L53 31Z" fill="url(#rf)" {O}/>'
    for x in (4, 16, 28, 40):
        s += f'<path d="M{x+1} 24L{x+1} 29" stroke="#b9e0ff" stroke-width="1.5"/>'
    s += f'<rect x="15" y="38" width="20" height="16" fill="#6f6a5d" {O}/>'
    for y in range(41, 54, 3):
        s += f'<line x1="16" y1="{y}" x2="34" y2="{y}" stroke="#4d493f" stroke-width="1"/>'
    s += windows([8, 39, 45], 37)
    s += f'<rect x="38" y="46" width="10" height="5" rx="1" fill="{c["main"]}" {O2}/>'
    return svg(s + flag(10, 30, t, 12), bdefs(t))


def b_city(t):
    s = '<ellipse cx="32" cy="57" rx="28" ry="4.5" fill="#000" opacity=".25"/>'
    def house(x, y, w, h, roof_h):
        o = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="url(#wl)" {O}/>'
        o += f'<path d="M{x-2} {y+1}L{x+w/2} {y-roof_h}L{x+w+2} {y+1}Z" fill="url(#rf)" {O}/>'
        o += windows([x + 3, x + w - 7], y + 4)
        o += f'<rect x="{x+w/2-2.5}" y="{y+h-7}" width="5" height="7" fill="#6a4d31" {O2}/>'
        return o
    s += house(30, 20, 22, 20, 10)
    s += f'<rect x="8" y="16" width="16" height="38" fill="url(#wl2)" {O}/>' + f'<path d="M6 17H26V13H6Z" fill="url(#rf)" {O}/>'
    s += ''.join(windows([11, 17], y, 3.5, 4) for y in (20, 28, 36, 44))
    s += house(22, 38, 24, 16, 9)
    return svg(s + flag(54, 52, t, 14), bdefs(t))


def b_airport(t):
    c = TEAMS[t]
    s = '<rect x="0" y="46" width="64" height="12" fill="#6d6c66"/><path d="M4 52h8M18 52h8M32 52h8M46 52h8M60 52h4" stroke="#f3eedf" stroke-width="1.6"/>'
    s += '<path d="M0 46H64M0 58H64" stroke="#4b4a45" stroke-width="1"/>'
    s += '<ellipse cx="28" cy="46" rx="24" ry="3.5" fill="#000" opacity=".25"/>'
    s += f'<path d="M4 46V30Q4 16 22 16H30Q48 16 48 30V46Z" fill="url(#rf)" {O}/>'
    for x in (14, 26, 38):
        s += f'<path d="M{x} 18.5V46" stroke="{c["dark"]}" stroke-width="1.2"/>'
    s += f'<path d="M14 46V33H38V46Z" fill="#3e3c36" {O}/><path d="M14 37H38M14 41H38" stroke="#57544b" stroke-width="1"/>'
    s += f'<rect x="51" y="20" width="7" height="26" fill="url(#wl2)" {O}/><path d="M48 21L50 13H59L61 21Z" fill="#8fd0f4" {O}/><rect x="49" y="10" width="11" height="3.5" rx="1" fill="url(#rf)" {O2}/>'
    return svg(s + flag(54, 10, t, 8), bdefs(t))


def b_oil(t):
    c = TEAMS[t]
    s = '<ellipse cx="32" cy="56" rx="26" ry="4.5" fill="#000" opacity=".25"/>'
    s += f'<rect x="8" y="48" width="48" height="7" rx="1.5" fill="#8d887a" {O}/>'
    s += f'<path d="M24 49L31 22L38 49" fill="none" stroke="{OL}" stroke-width="4.5" stroke-linejoin="round"/><path d="M24 49L31 22L38 49M27 38H35" fill="none" stroke="#d9d4c3" stroke-width="2.4" stroke-linejoin="round"/>'
    s += f'<g transform="rotate(-12 31 22)"><rect x="10" y="19" width="38" height="6" rx="2" fill="url(#rf)" {O}/>'
    s += f'<path d="M48 16Q56 22 48 28Z" fill="#4b4943" {O}/><line x1="51" y1="25" x2="51" y2="46" stroke="{OL}" stroke-width="1.4"/></g>'
    s += f'<circle cx="31" cy="22" r="2.5" fill="#555" {O2}/>'
    s += f'<rect x="10" y="34" width="10" height="14" rx="2" fill="#5a5850" {O}/><circle cx="15" cy="27" r="2" fill="#555" {O2}/><path d="M15 29V34" stroke="{OL}" stroke-width="1.5"/>'
    s += f'<rect x="47" y="40" width="7" height="8" rx="1" fill="#2a2926" {O2}/>'
    return svg(s + flag(59, 48, t, 12), bdefs(t))


def b_oilrig(t):
    """An oil platform at sea: a deck on four legs standing in the water, a derrick, a cabin and a flare stack, flying its side's flag."""
    s = '<ellipse cx="32" cy="56" rx="27" ry="4" fill="#0b3a66" opacity=".28"/>'
    for x in (13, 23, 41, 51):  # legs, with a ring of foam where each meets the water
        s += f'<rect x="{x - 2.5}" y="38" width="5" height="17" rx="1" fill="#8d887a" {O}/>'
        s += f'<ellipse cx="{x}" cy="55" rx="5" ry="1.8" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".8"/>'
    s += f'<path d="M13 41L23 51M23 41L13 51M41 41L51 51M51 41L41 51" stroke="{OL}" stroke-width="1.2" opacity=".7"/>'
    s += f'<rect x="7" y="33" width="50" height="7" rx="1.5" fill="url(#rf)" {O}/>'
    s += f'<path d="M9 35.5H55" stroke="#ffffff" stroke-width="1.2" opacity=".35" stroke-linecap="round"/>'
    # derrick: a lattice tower
    s += f'<path d="M34 33L40 7L46 33" fill="none" stroke="{OL}" stroke-width="4" stroke-linejoin="round"/>'
    s += f'<path d="M34 33L40 7L46 33M35.5 26H44.5M37 19H43M38.4 13H41.6M35.5 26L43 19M44.5 26L37 19" fill="none" stroke="#d9d4c3" stroke-width="1.8" stroke-linejoin="round"/>'
    s += f'<rect x="37.5" y="4.5" width="5" height="3.5" rx="1" fill="#5a5850" {O2}/>'
    # cabin with windows
    s += f'<rect x="11" y="23" width="17" height="10" rx="1.5" fill="url(#wl)" {O}/>'
    s += windows((14, 20), 26, 3.6, 3.6)
    # flare stack with a small flame
    s += f'<path d="M53 33L55 15" stroke="{OL}" stroke-width="3.4" stroke-linecap="round"/><path d="M53 33L55 15" stroke="#9b968a" stroke-width="1.8" stroke-linecap="round"/>'
    s += f'<path d="M55 15Q51 10 55 5Q56 9 58.5 10Q59 14 55 15Z" fill="#ffb02e" {O2}/><path d="M55 14Q53.6 11 55.4 9Q56.4 12 55 14Z" fill="#fff1a8"/>'
    return svg(s + flag(12, 23, t, 12), bdefs(t))

# ---------------------------------------------------------------- run
def main():
    for i in range(4):
        save('tiles', f'grass_{i}', svg(grass(100 + i)))
    import itertools
    for k in range(16):
        arms = ''.join(a for j, a in enumerate(ORDER) if k >> j & 1) or 'none'
        a = '' if arms == 'none' else arms
        save('tiles/road', f'road_{arms}', road(a, 200 + k))
        save('tiles/river', f'river_{arms}', river(a, 300 + k))
        save('tiles/shore', f'shore_{arms}', shore_tile(a, 400 + k))
    save('tiles/river', 'bridge_ew', bridge('ew', 301))
    save('tiles/river', 'bridge_ns', bridge('ns', 302))
    save('tiles', 'bridge_deck_ew', bridge_deck('ew'))
    save('tiles', 'bridge_deck_ns', bridge_deck('ns'))
    for cn in ('ne', 'se', 'sw', 'nw'):
        save('tiles/shore', f'corner_{cn}', shore_corner(cn))
    for i in range(3):
        save('tiles', f'sea_{i}', sea(500 + i))
    save('tiles', 'mountain_0', mountain(600))
    save('tiles', 'mountain_1', mountain(601, big=False))
    save('tiles', 'hills', hills(610))
    save('tiles', 'forest_0', forest(700))
    save('tiles', 'forest_1', forest(701))
    save('tiles', 'forest_pine', forest(702, pine=True))
    for t in ('red', 'blue'):
        save('units', f'rifle_{t}', unit_rifle(t))
        save('units', f'rocket_{t}', unit_bazooka(t))
        save('units', f'car_{t}', unit_car(t))
        save('units', f'tank_{t}', unit_tank(t))
        save('units', f'heavytank_{t}', unit_heavytank(t))
        save('units', f'artillery_{t}', unit_artillery(t))
        save('units', f'fighter_{t}', unit_fighter(t))
        save('units', f'bomber_{t}', unit_bomber(t))
        save('units', f'gunboat_{t}', unit_gunboat(t))
        save('units', f'missileboat_{t}', unit_missileboat(t))
        save('units', f'flakboat_{t}', unit_flakboat(t))
    for t in ('red', 'blue', 'neutral'):
        save('buildings', f'hq_{t}', b_hq(t))
        save('buildings', f'factory_{t}', b_factory(t))
        save('buildings', f'city_{t}', b_city(t))
        save('buildings', f'airport_{t}', b_airport(t))
        save('buildings', f'oil_{t}', b_oil(t))
        save('buildings', f'oilrig_{t}', b_oilrig(t))
    print(len(manifest), 'assets')


main()
