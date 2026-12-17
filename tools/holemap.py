#!/usr/bin/env python3
"""Maps of Holed Out's holes, drawn from above from the original course files (docs/course_format.md says what's in
them and how the game reads them).

usage: holemap.py [--far] ORIGDIR OUTDIR
  --far    the whole hole, everything in the data, rather than the limits and the tee box (below)
  ORIGDIR  the original discs' files: main/, extra1/, extra2/ (build/orig, from make orig)
  OUTDIR   gets, for each course NAME (CONE, PINE, GLEN, EAGL, DUNE, OWLE):
             NAME/NN.svg, NAME/NN.png  hole NN's map (01-18)
             NAME.json                 the course's holes as read (trees, areas, the fixed fields)
           and legend.svg, the key (the same for every map), and index.html, every map on one page, each course's
           with the key above it, and the clubs' distances (CLUBS).

The map is the hole as the game has it in its own units (16 to the yard), looking down: the tee at the bottom and the
cup, at the origin, at the top; +x is to the right as the golfer at the tee looks at the green, as the game's view draws
it. Each area is filled as the game fills it, as a fan of triangles from its first point, in the order the file has them
(later ones over earlier ones), in the mean colour of the game's dither for its type. Each map's left, right and top
edges are the hole's limits (&43EC-&43F1, L3043), and its bottom edge is TEE_MARGIN below the tee box (the smallest area
the tee is in); the sides widen if the tee box crosses them (Cone Links 14, by a yard and a half). Everything else is
cut off at the edges, unless --far. Trees are the square the ball hits (L2970: within 60 units in x and z). The rings
are 50 yards apart from the cup, labelled along the line to the tee. The arrow from the cup is the green's slope (&43F4,
L1578), pointing as the panel's dial would from the tee and longer the steeper it is (SLOPE_BASE and SLOPE_SCALE). PNGs
are 2 pixels a yard, written here without any imaging library; they have no text.
"""
import json, math, os, struct, sys, zlib

HOLE = 0x300
UNITS_PER_YARD = 16
DISCS = {'main': ('CONE', 'PINE'), 'extra1': ('GLEN', 'EAGL'), 'extra2': ('DUNE', 'OWLE')}
NAMES = {'CONE': 'Cone Links', 'PINE': 'Pine Isles', 'GLEN': 'Glen Aigre', 'EAGL': 'Eagle Park',
         'DUNE': 'Dune Royal', 'OWLE': 'Owlet Wood'}

# The game's MODE 1 colours: 0 black, 1 red, 2 green, 3 cyan.
PALETTE = [(0, 0, 0), (255, 0, 0), (0, 255, 0), (0, 255, 255)]
# Each area type's 2 x 4 pixel dither (L3FF8, as L1A65 copies it to L1C15 for the fill: four pixels of the even rows,
# then four of the odd), as logical colours, and what the game calls a ball on it (the lie, L2865 and L0552-L059A).
DITHER = {
    0: ((3, 2, 3, 2), (2, 3, 2, 3)),
    1: ((2, 1, 2, 1), (1, 2, 1, 2)),
    2: ((1, 3, 1, 3), (3, 1, 3, 1)),
    3: ((3, 3, 3, 3), (3, 3, 3, 3)),
    4: ((1, 1, 1, 1), (1, 1, 1, 1)),
    5: ((2, 2, 2, 2), (2, 2, 2, 2)),
    6: ((0, 3, 0, 3), (3, 0, 3, 0)),
    7: ((2, 0, 2, 0), (0, 2, 0, 2)),
    8: ((0, 1, 0, 1), (1, 0, 1, 0)),
    9: ((0, 0, 0, 2), (0, 2, 0, 0)),
    10: ((0, 1, 0, 2), (0, 2, 0, 1)),
}
KIND = {1: 'bunker', 2: 'path', 5: 'green', 6: 'water', 7: 'fairway', 9: 'rough'}


def mean_colour(t):
    px = [PALETTE[c] for row in DITHER[t] for c in row]
    return tuple(round(sum(p[i] for p in px) / len(px)) for i in range(3))


# PNG palette indexes: the area types' mean colours, then the map's own.
P_BG, P_TREE, P_TREE_EDGE, P_TEE, P_CUP, P_FLAG, P_RING, P_SLOPE = range(11, 19)
PNG_PALETTE = [mean_colour(t) for t in range(11)] + [
    (0, 0, 0), (96, 96, 0), (0, 255, 255), (255, 255, 255), (255, 255, 255), (255, 0, 0), (110, 110, 110), (0, 0, 0)]
TREE_HALF = 60          # L2970: a tree is hit within 60 units in x and z (CMP #&3C)
# Each club's carry and total in yards at full power, no wind, on fairway: measured in the original game by
# tools/club_distances.mjs (docs/clubs.md has the same table). On index.html.
CLUBS = [('1 wood', 176, 259), ('3 wood', 162, 232), ('5 wood', 157, 223), ('1 iron', 152, 214), ('2 iron', 143, 197),
         ('3 iron', 138, 189), ('4 iron', 133, 180), ('5 iron', 128, 172), ('6 iron', 124, 164), ('7 iron', 119, 156),
         ('8 iron', 105, 133), ('9 iron', 90, 112), ('wedge', 71, 84),
         ('putter, on the green', '-', 44), ('putter, off the green', 58, '103 (85-110)')]
THUMB = 0.5             # index.html's maps, at this fraction of their size: all to the same scale
SLOPE_BASE, SLOPE_SCALE = 120, 28  # the slope's arrow: this long and this more a step of slope (15 to 24 yards)
TEE_MARGIN = 160        # the map's bottom edge, beyond the tee box's end (10 yards)


def hexrgb(c):
    return '#%02x%02x%02x' % c


def s16(b, o):
    return struct.unpack_from('<h', b, o)[0]


def parse(h):
    """One hole's 768 bytes, as the game reads them at &4100."""
    o = 0
    trees = []
    for _ in range(h[o]):                       # L1F37: a count, then 4 bytes a tree
        trees.append((s16(h, o + 1), s16(h, o + 3)))
        o += 4
    o += 1
    areas = []
    for _ in range(h[o]):                       # L1826: a count; L187A: per area a type, n, then n + 1 points
        t, n = h[o + 1], h[o + 2]
        pts = [(s16(h, o + 3 + 4 * i), s16(h, o + 5 + 4 * i)) for i in range(n + 1)]
        areas.append({'type': t, 'points': pts})
        o += 2 + 4 * (n + 1)
    end = o + 1
    return {
        'trees': trees,
        'areas': areas,
        'end': 0x4100 + end,                    # the first byte the game doesn't read before &43E8
        'tee': (s16(h, 0x2E8), s16(h, 0x2EA)),  # &43E8: where the ball starts (L0437)
        'limits': {'min_z': s16(h, 0x2EC), 'min_x': s16(h, 0x2EE), 'max_x': s16(h, 0x2F0)},  # L3043
        'unused_43f2': s16(h, 0x2F2),
        'slope': (s16(h, 0x2F4), s16(h, 0x2F6)),  # &43F4: the green's slope (L1578)
        'number': h[0x2F8],                     # &43F8: the hole's number (L0437)
        'par': h[0x2F9],                        # &43F9 (L0437, L2FAD)
        'yards': int('%x' % (h[0x2FB] * 256 + h[0x2FA])),  # &43FA: the length in yards, BCD (L0437)
    }


def course_holes(orig, disc, course):
    """A course's 18 holes: NAME1 holds holes 1-9 at its start, NAME2 holes 10-18, &300 bytes each."""
    data = b''.join(open(os.path.join(orig, disc, f'{course}{n}'), 'rb').read()[:9 * HOLE] for n in (1, 2))
    return [data[i * HOLE:(i + 1) * HOLE] for i in range(18)]


def fan(points):
    """The triangles the game fills for an area (L187A-L18E9): from the first point to each pair of the rest in turn,
    and from the last of them back to the first of them."""
    a, rim = points[0], points[1:]
    return [(a, rim[i], rim[(i + 1) % len(rim)]) for i in range(len(rim))]


def fill_triangle(img, w, h, pts, c):
    """Fill a triangle, given in pixels, into rows of bytes: the pixels whose centres are inside it."""
    ylo = max(0, math.ceil(min(p[1] for p in pts) - 0.5))
    yhi = min(h - 1, math.floor(max(p[1] for p in pts) - 0.5))
    edges = [(pts[i], pts[(i + 1) % 3]) for i in range(3)]
    for y in range(ylo, yhi + 1):
        yc = y + 0.5
        xs = []
        for (ax, ay), (bx, by) in edges:
            if (ay <= yc < by) or (by <= yc < ay):
                xs.append(ax + (yc - ay) * (bx - ax) / (by - ay))
        if len(xs) >= 2:
            lo = max(0, math.ceil(min(xs) - 0.5))
            hi = min(w - 1, math.floor(max(xs) - 0.5))
            if hi >= lo:
                img[y][lo:hi + 1] = bytes([c]) * (hi - lo + 1)


def slope_arrow(hole):
    """The green's slope as an arrow from the cup, pointing the way it pushes the ball (as the panel's dial
    points, L2DAC, in a view from the tee), SLOPE_BASE long and SLOPE_SCALE more a step: triangles in game units."""
    sx, sz = hole['slope']
    n = math.hypot(sx, sz)
    if n == 0:
        return []
    ux, uz = sx / n, sz / n                     # along the arrow
    vx, vz = -uz, ux                            # across it
    tip, head, shaft, wing = SLOPE_BASE + n * SLOPE_SCALE, 100, 22, 75

    def at(a, b):                               # a along the arrow from the cup, b across
        return (a * ux + b * vx, a * uz + b * vz)
    neck = tip - head
    return [(at(0, -shaft), at(neck, -shaft), at(neck, shaft)),
            (at(0, -shaft), at(neck, shaft), at(0, shaft)),
            (at(neck, -wing), at(tip, 0), at(neck, wing))]


def whole_frame(hole):
    """Everything in the hole's data, with a margin."""
    pts = list(hole['trees']) + [hole['tee'], (0, 0)] + [p for a in hole['areas'] for p in a['points']]
    m = 240
    return (min(p[0] for p in pts) - m, min(p[1] for p in pts) - m,
            max(p[0] for p in pts) + m, max(p[1] for p in pts) + m)


def in_area(points, p):
    """Whether p is in any of the area's triangles (edges included)."""
    def side(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    for a, b, c in fan(points):
        d = (side(a, b, p), side(b, c, p), side(c, a, p))
        if (min(d) >= 0 or max(d) <= 0) and side(a, b, c) != 0:
            return True
    return False


def tee_box(hole):
    """The tee box: the smallest area (by its extent) that the tee is in. A fairway quadrilateral in every hole."""
    def extent(a):
        xs, zs = [x for x, z in a['points']], [z for x, z in a['points']]
        return (max(xs) - min(xs)) * (max(zs) - min(zs))
    return min((a for a in hole['areas'] if in_area(a['points'], hole['tee'])), key=extent)


def limits_frame(hole):
    """The limits on three sides, and TEE_MARGIN below the tee box at the bottom; the sides widened if the tee box
    crosses them."""
    lim, box = hole['limits'], tee_box(hole)['points']
    return (min(lim['min_x'], min(x for x, z in box)), lim['min_z'],
            max(lim['max_x'], max(x for x, z in box)), max(z for x, z in box) + TEE_MARGIN)


def frame(hole, far):
    """The map's extent in game units: the limits and the tee box, or with far the whole hole."""
    return whole_frame(hole) if far else limits_frame(hole)


def legend_svg():
    """The key, the same for every map (legend.svg): the area types, a tree, the tee, the cup, the rings and the
    green's slope, at the maps' scale."""
    items = [(f'<rect x="{{x}}" y="40" width="130" height="130" fill="{hexrgb(mean_colour(t))}" stroke="#888" '
              f'stroke-width="8"/>', KIND[t]) for t in (9, 7, 5, 1, 2, 6)]
    items += [(f'<rect x="{{x}}" y="45" width="{2 * TREE_HALF}" height="{2 * TREE_HALF}" fill="#606000" '
               f'stroke="#0ff" stroke-width="12"/>', 'tree'),
              ('<circle cx="{x65}" cy="105" r="70" fill="#fff"/>', 'tee'),
              ('<line x1="{x40}" y1="170" x2="{x40}" y2="0" stroke="#fff" stroke-width="20"/>'
               '<polygon points="{x40},0 {x140},35 {x40},70" fill="#f00"/>', 'cup'),
              ('<path d="M{x0} 170 A 300 300 0 0 1 {x130} 40" fill="none" stroke="#6e6e6e" stroke-width="14"/>',
               'rings 50 yards apart'),
              ('<rect x="{x0}" y="40" width="200" height="130" fill="#0f0"/><polygon points="{x20},90 {x110},90 '
               '{x110},60 {x180},105 {x110},150 {x110},120 {x20},120" fill="#000"/>',
               'green\'s slope: downhill, longer is steeper')]
    out, x = [], 100
    for mark, label in items:
        lx = x + (240 if 'slope' in label else 170)
        out.append(mark.format(x=x, x0=x, x20=x + 20, x40=x + 40, x65=x + 65, x110=x + 110, x130=x + 130,
                               x140=x + 140, x180=x + 180) +
                   f'<text x="{lx}" y="{150}" fill="#ccc" font-size="130">{label}</text>')
        x += (240 if 'slope' in label else 170) + 75 * len(label) + 150
    w, h = x - 50, 220
    return '\n'.join([f'<svg xmlns="http://www.w3.org/2000/svg" width="{w / 8:.0f}" height="{h / 8:.0f}" '
                      f'viewBox="0 -10 {w} {h}" font-family="Helvetica, Arial, sans-serif">',
                      f'<rect x="0" y="-10" width="{w}" height="{h}" fill="#000"/>'] + out + ['</svg>']) + '\n'


def svg(course, hole, extent):
    x0, z0, x1, z1 = extent
    head = 330                                  # room for the title above the map, in game units
    w, h = x1 - x0, z1 - z0 + head
    scale = 1 / 8                               # SVG pixels a game unit: 2 a yard
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w * scale:.0f}" height="{h * scale:.0f}" '
           f'viewBox="{x0} {z0 - head} {w} {h}" font-family="Helvetica, Arial, sans-serif">',
           f'<rect x="{x0}" y="{z0 - head}" width="{w}" height="{h}" fill="#000"/>',
           f'<clipPath id="map"><rect x="{x0}" y="{z0}" width="{x1 - x0}" height="{z1 - z0}"/></clipPath>',
           '<g clip-path="url(#map)">']
    for i, a in enumerate(hole['areas']):
        d = []
        for tri in fan(a['points']):
            (ax, az), (bx, bz), (cx, cz) = tri
            if (bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0:   # one winding for all, so they unite
                tri = (tri[0], tri[2], tri[1])
            d.append('M' + ' '.join(f'{x},{z}' for x, z in tri) + 'Z')
        kind = KIND.get(a['type'], f'type {a["type"]}')
        out.append(f'<path d="{"".join(d)}" fill="{hexrgb(mean_colour(a["type"]))}">'
                   f'<title>area {i}: {kind} (type {a["type"]}, {len(a["points"]) - 1} points)</title></path>')
    tx, tz = hole['tee']
    tee_dist = math.hypot(tx, tz)
    labels = []
    for r in range(1, 12):                      # every 50 yards from the cup
        rad = r * 50 * UNITS_PER_YARD
        out.append(f'<circle cx="0" cy="0" r="{rad}" fill="none" stroke="#6e6e6e" stroke-width="10" '
                   f'stroke-dasharray="{"60 60" if r % 2 else "none"}"/>')
        if rad < tee_dist - 400:                # labelled where it crosses the line from the cup to the tee
            lx, lz = tx * rad / tee_dist, tz * rad / tee_dist
            labels.append(f'<text x="{lx:.0f}" y="{lz:.0f}" fill="#ddd" font-size="120" text-anchor="middle" '
                          f'dominant-baseline="central" stroke="#000" stroke-width="36" paint-order="stroke">'
                          f'{r * 50}</text>')
    for x, z in hole['trees']:
        out.append(f'<rect x="{x - TREE_HALF}" y="{z - TREE_HALF}" width="{2 * TREE_HALF}" height="{2 * TREE_HALF}"'
                   f' fill="#606000" stroke="#0ff" stroke-width="12"/>')
    out += labels
    out.append(f'<circle cx="{tx}" cy="{tz}" r="70" fill="#fff"/>'
               + (f'<text x="{tx + 110}" y="{tz + 50}"' if tx + 110 + 85 * len(f'tee, {hole["yards"]} yards') < x1 else
                  f'<text x="{tx - 110}" y="{tz + 50}" text-anchor="end"') +   # to the tee's left if it won't fit
               f' fill="#fff" font-size="150">tee, {hole["yards"]} yards</text>')
    for tri in slope_arrow(hole):
        out.append('<polygon points="' + ' '.join(f'{x:.0f},{z:.0f}' for x, z in tri) + '" fill="#000"/>')
    out.append('<line x1="0" y1="0" x2="0" y2="-360" stroke="#fff" stroke-width="20"/>'
               '<path d="M0,-360 L220,-290 L0,-220Z" fill="#f00"/><circle cx="0" cy="0" r="40" fill="#fff"/>')
    out.append('</g>')
    title = f'{NAMES[course]}, hole {hole["number"]}: par {hole["par"]}, {hole["yards"]} yards'
    out.append(f'<text x="{x0 + 100}" y="{z0 - head + 220}" fill="#fff" font-size="190">{title}</text>')
    out.append('</svg>')
    return '\n'.join(out) + '\n'


def png(hole, extent):
    """The same map as a palette PNG, 2 pixels a yard (8 units a pixel), without text."""
    x0, z0, x1, z1 = extent
    k = 8
    w, h = math.ceil((x1 - x0) / k), math.ceil((z1 - z0) / k)    # whole pixels inside the frame
    img = [bytearray([P_BG]) * w for _ in range(h)]

    def px(x, z):
        return (x - x0) / k, (z - z0) / k

    def rect(xa, za, xb, zb, c):
        (ca, ra), (cb, rb) = px(xa, za), px(xb, zb)
        for y in range(max(0, round(ra)), min(h, round(rb) + 1)):
            lo, hi = max(0, round(ca)), min(w - 1, round(cb))
            if hi >= lo:
                img[y][lo:hi + 1] = bytes([c]) * (hi - lo + 1)

    def dot(x, z, r, c):
        cx, cy = px(x, z)
        for y in range(max(0, math.floor(cy - r)), min(h, math.ceil(cy + r) + 1)):
            d = r * r - (y - cy) ** 2
            if d >= 0:
                s = math.sqrt(d)
                lo, hi = max(0, round(cx - s)), min(w - 1, round(cx + s))
                if hi >= lo:
                    img[y][lo:hi + 1] = bytes([c]) * (hi - lo + 1)

    def plot(x, y, c):
        if 0 <= x < w and 0 <= y < h:
            img[y][x] = c

    for i, a in enumerate(hole['areas']):
        for tri in fan(a['points']):
            fill_triangle(img, w, h, [px(*p) for p in tri], a['type'])
    for r in range(1, 12):
        rad = r * 50 * UNITS_PER_YARD / k
        cx, cy = px(0, 0)
        steps = int(2 * math.pi * rad)
        for i in range(steps):
            if r % 2 == 0 or (i // 8) % 2 == 0:
                a = 2 * math.pi * i / steps
                plot(round(cx + rad * math.cos(a)), round(cy + rad * math.sin(a)), P_RING)
    for x, z in hole['trees']:
        rect(x - TREE_HALF, z - TREE_HALF, x + TREE_HALF, z + TREE_HALF, P_TREE_EDGE)
        rect(x - TREE_HALF + 12, z - TREE_HALF + 12, x + TREE_HALF - 12, z + TREE_HALF - 12, P_TREE)
    dot(*hole['tee'], 70 / k, P_TEE)
    for tri in slope_arrow(hole):
        fill_triangle(img, w, h, [px(*p) for p in tri], P_SLOPE)
    rect(-10, -360, 10, 0, P_CUP)
    for i in range(28):                         # the flag: a triangle off the pole's top
        rect(0, -360 + 5 * i, 220 - 16 * i, -355 + 5 * i, P_FLAG)
    dot(0, 0, 40 / k, P_CUP)

    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF)
    raw = b''.join(b'\0' + bytes(row) for row in img)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 3, 0, 0, 0)) +
            chunk(b'PLTE', b''.join(bytes(c) for c in PNG_PALETTE)) + chunk(b'IDAT', zlib.compress(raw, 9)) +
            chunk(b'IEND', b''))


def main():
    args = sys.argv[1:]
    far = '--far' in args
    args = [a for a in args if a != '--far']
    if len(args) != 2:
        sys.exit(__doc__)
    orig, out = args
    index = ['<!DOCTYPE html><html><head><meta charset="utf-8"><title>Holed Out: hole maps</title><style>',
             'body{background:#222;color:#ddd;font-family:Helvetica,Arial,sans-serif}',
             'div{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}',
             'table{border-collapse:collapse}td,th{padding:1px 10px;text-align:right}th:first-child,td:first-child'
             '{text-align:left}tr:nth-child(even){background:#333}p img{max-width:100%}</style></head>',
             '<body>',
             '<h1>Holed Out: hole maps</h1><p>From the original course files by tools/holemap.py;'
             ' docs/course_format.md describes the data.</p>',
             '<h2>Clubs</h2><p>How far each club hits the ball at full power (the meter at 100%), with no wind, on the'
             ' fairway, in yards: carry to the first bounce, total to where it stops. Less power goes as far in'
             ' proportion: 50% half as far. The rough stops the ball sooner, and the wind is yours to judge.'
             ' On the green (within 25 yards of the cup) the putter rolls the ball, with no slope here; the slope'
             ' is yours to judge. Off the green its roll is bumped at random: 103 yards is the median, half'
             ' between 85 and 110.</p>',
             '<table><tr><th>club</th><th>carry</th><th>total</th></tr>' +
             ''.join(f'<tr><td>{c}</td><td>{a}</td><td>{t}</td></tr>' for c, a, t in CLUBS) + '</table>']
    for disc, courses in DISCS.items():
        for course in courses:
            os.makedirs(os.path.join(out, course), exist_ok=True)
            holes = [parse(h) for h in course_holes(orig, disc, course)]
            index.append(f'<h2>{NAMES[course]}: par {sum(h["par"] for h in holes)}, '
                         f'{sum(h["yards"] for h in holes)} yards</h2><p><img src="legend.svg"></p><div>')
            for n, hole in enumerate(holes, 1):
                assert hole['number'] == n, f'{course} hole {n} says it is hole {hole["number"]}'
                assert hole['end'] <= 0x43E8, f'{course} hole {n} runs into &43E8'
                extent = frame(hole, far)
                open(os.path.join(out, course, f'{n:02}.svg'), 'w').write(svg(course, hole, extent))
                open(os.path.join(out, course, f'{n:02}.png'), 'wb').write(png(hole, extent))
                index.append(f'<a href="{course}/{n:02}.svg"><img src="{course}/{n:02}.svg" '
                             f'width="{(extent[2] - extent[0]) / 8 * THUMB:.0f}" '   # all to the same scale
                             f'title="{NAMES[course]} {n}"></a>')
            index.append('</div>')
            json.dump({'course': NAMES[course], 'holes': holes}, open(os.path.join(out, f'{course}.json'), 'w'),
                      indent=1)
            print(f'{NAMES[course]}: 18 holes, par {sum(h["par"] for h in holes)}, '
                  f'{sum(h["yards"] for h in holes)} yards')
    open(os.path.join(out, 'legend.svg'), 'w').write(legend_svg())
    index.append('</body></html>')
    open(os.path.join(out, 'index.html'), 'w').write('\n'.join(index) + '\n')


if __name__ == '__main__':
    main()
