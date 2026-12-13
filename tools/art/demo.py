import sys, random
from PIL import Image
A = sys.argv[1]; T = 64
def img(n): return Image.open(f'{A}/{n}.png').convert('RGBA').resize((T, T), Image.LANCZOS)
def key(m, x, y, test):
    k = ''
    for c, dx, dy in (('n',0,-1),('e',1,0),('s',0,1),('w',-1,0)):
        nx, ny = x+dx, y+dy
        if 0 <= ny < len(m) and 0 <= nx < len(m[0]):
            if test(m[ny][nx]): k += c
        elif test(m[y][x]) and test(m[y-dy][x-dx] if 0<=y-dy<len(m) and 0<=x-dx<len(m[0]) else ''): k += c
    return k or 'none'
def render(m, units, out, sea=False):
    H, W = len(m), len(m[0]); c = Image.new('RGBA', (W*T, H*T))
    for y in range(H):
        for x in range(W):
            t = m[y][x]; h = (x*7 + y*13) % 4
            if t in '~b' and sea:
                k = key(m, x, y, lambda v: v != '~')
                # key() treats off-map as continuing; for shore we want map edge = water
                k = ''.join(ch for ch, dx, dy in (('n',0,-1),('e',1,0),('s',0,1),('w',-1,0))
                            if 0 <= y+dy < H and 0 <= x+dx < W and m[y+dy][x+dx] not in '~b') or 'none'
                c.alpha_composite(img(f'tiles/shore/shore_{k}' if k != 'none' else f'tiles/sea_{h%3}'), (x*T, y*T))
                for cn, dx, dy in (('ne',1,-1),('se',1,1),('sw',-1,1),('nw',-1,-1)):
                    if 0<=y+dy<H and 0<=x+dx<W and m[y+dy][x+dx] not in '~b' and m[y][x+dx] in '~b' and m[y+dy][x] in '~b':
                        c.alpha_composite(img(f'tiles/shore/corner_{cn}'), (x*T, y*T))
                if t == 'b':
                    ew = x > 0 and m[y][x-1] in '=b' or x < W-1 and m[y][x+1] in '=b'
                    c.alpha_composite(img('tiles/bridge_deck_' + ('ew' if ew else 'ns')), (x*T, y*T))
            elif t == '~': c.alpha_composite(img('tiles/river/river_' + key(m, x, y, lambda v: v in '~b')), (x*T, y*T))
            elif t == 'b':
                ew = x > 0 and m[y][x-1] in '=b' or x < W-1 and m[y][x+1] in '=b'
                c.alpha_composite(img('tiles/river/bridge_' + ('ew' if ew else 'ns')), (x*T, y*T))
            elif t == '=': c.alpha_composite(img('tiles/road/road_' + key(m, x, y, lambda v: v in '=b')), (x*T, y*T))
            elif t == 'f': c.alpha_composite(img(f'tiles/forest_{h%2}'), (x*T, y*T))
            elif t == 'M': c.alpha_composite(img(f'tiles/mountain_{h%2}'), (x*T, y*T))
            elif t == 'h': c.alpha_composite(img('tiles/hills'), (x*T, y*T))
            else: c.alpha_composite(img(f'tiles/grass_{h}'), (x*T, y*T))
    for n, x, y, flip in units:
        i = img(n)
        if flip: i = i.transpose(Image.FLIP_LEFT_RIGHT)
        c.alpha_composite(i, (x*T, y*T))
    c.save(out)
lvl = ['ff......~~..ffMM', 'f..M....~~....fM', '..MM.f..~~..f...', '...f....~~......', '........~~...f..', '========bb======', '..f=....~~..=.f.', '...=.f..~~..=...', '...=====bb====..', 'M.f.....~~..f.ff', 'MM..f...~~...fff']
render(lvl, [('buildings/hq_blue',1,7,0),('buildings/factory_blue',1,4,0),('units/tank_blue',0,5,0),('units/rifle_blue',2,3,0),('units/rocket_blue',4,6,0),('units/car_blue',5,8,0),('units/fighter_blue',6,2,0),
  ('buildings/hq_red',14,8,1),('buildings/city_neutral',11,1,0),('buildings/oil_neutral',6,9,0),('units/tank_red',11,5,1),('units/rifle_red',13,3,1),('units/rocket_red',12,7,1),('units/car_red',15,5,1),('units/bomber_red',10,2,1),('buildings/airport_red',14,1,1)], sys.argv[2], sea=True)
coast = ['~~~~~~~~~~~~', '~~~~~...~~~~', '~~.....M..~~', '~...ff.MM..~', '~..======...', '~~.=....f.~~', '~~~=.h..~~~~', '~~~=..~~~~~~', '~~~~~~~~~~~~']
render(coast, [('buildings/factory_red',4,3,0),('units/tank_red',6,5,0),('buildings/city_blue',9,4,0),('units/fighter_red',2,7,0)], sys.argv[3], sea=True)
