#!/usr/bin/env python3
"""Maps of Holed Out's holes, drawn from above from the original course files (docs/course_format.md says what's in
them and how the game reads them).

usage: holemap.py [--far] ORIGDIR OUTDIR
  --far    take in the far rough and its trees, and the stray trees to the side and behind the tee (below): the maps
           are then about half as tall again
  ORIGDIR  the original discs' files: main/, extra1/, extra2/ (build/orig, from make orig)
  OUTDIR   gets, for each course NAME (CONE, PINE, GLEN, EAGL, DUNE, OWLE):
             NAME/NN.svg, NAME/NN.png  hole NN's map (01-18)
             NAME.json                 the course's holes as read (trees, areas, the fixed fields)
           and index.html, every map on one page.

The map is the hole as the game has it in its own units (16 to the yard), looking down: the tee at the bottom and the
cup, at the origin, at the top; +x is to the right as the golfer at the tee looks at the green, as the game's view draws
it. Each area is filled as the game fills it, as a fan of triangles from its first point, in the order the file has them
(later ones over earlier ones), in the mean colour of the game's dither for its type. Nearly every hole has a patch of
rough far beyond the green (z -5264 to -9600) with trees on it, the wood seen behind the green; the maps leave it out
(anything wholly beyond FAR_Z), with any tree beyond FAR_X to the side (one, on Owlet Wood 1) and any tree behind the
tee beyond the end of the rough (six, on Pine Isles 6 and 17), unless --far. Trees are the square the ball hits (L2970:
within 60 units in x and z). The rings are 50 yards apart from the cup, labelled along the line to the tee; the dashed
lines are the limits at &43EC-&43F1 (L3043). PNGs are 2 pixels a yard, written here without any imaging library; they
have no text.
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
P_BG, P_TREE, P_TREE_EDGE, P_TEE, P_CUP, P_FLAG, P_RING, P_LIMIT = range(11, 19)
PNG_PALETTE = [mean_colour(t) for t in range(11)] + [
    (0, 0, 0), (96, 96, 0), (0, 255, 255), (255, 255, 255), (255, 255, 255), (255, 0, 0), (110, 110, 110),
    (200, 200, 200)]
TREE_HALF = 60          # L2970: a tree is hit within 60 units in x and z (CMP #&3C)
# Beyond this z (250 yards behind the cup) is the far rough and its trees. In all 108 holes the far patches' points
# and trees are at z -5264 or beyond, and every other area's points and tree at -2912 or nearer.
FAR_Z = -4000
# Further than this to the side (250 yards either way) is a stray tree. In all 108 holes one tree is (6304 on Owlet
# Wood 1), and every other tree and area point is within 3200.
FAR_X = 4000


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


def is_far(points):
    """Wholly beyond FAR_Z, or wholly beyond FAR_X to one side."""
    return (all(z < FAR_Z for x, z in points) or all(x > FAR_X for x, z in points) or
            all(x < -FAR_X for x, z in points))


def far_part(hole):
    """What the maps leave out unless --far: the far rough's areas and the trees beyond the green, the trees far to
    the side, and the trees behind the tee that stand beyond the end of every area (the game's view looks forward
    from the ball, so it never shows them)."""
    areas = [a for a in hole['areas'] if is_far(a['points'])]
    assert all(is_far(a['points']) or all(z >= FAR_Z and abs(x) <= FAR_X for x, z in a['points'])
               for a in hole['areas']), f'hole {hole["number"]}: an area straddles FAR_Z or FAR_X'
    end = max(z for a in hole['areas'] if a not in areas for x, z in a['points'])
    beyond = [t for t in hole['trees'] if t[1] < FAR_Z]
    aside = [t for t in hole['trees'] if is_far([t]) and t[1] >= FAR_Z]
    past_tee = [t for t in hole['trees'] if t[1] > end and t not in aside]
    return areas, beyond, aside, past_tee


def frame(hole, far):
    """The map's extent in game units: everything (but what far_part has, unless far), with a margin."""
    areas, *trees = far_part(hole)
    left_out = [] if far else [t for group in trees for t in group]
    pts = [t for t in hole['trees'] if t not in left_out] + [hole['tee'], (0, 0)]
    for a in hole['areas']:
        if far or a not in areas:
            pts += a['points']
    m = 240
    return (min(p[0] for p in pts) - m, min(p[1] for p in pts) - m,
            max(p[0] for p in pts) + m, max(p[1] for p in pts) + m)


def svg(course, hole, far):
    x0, z0, x1, z1 = frame(hole, far)
    far_areas, far_trees, aside, past_tee = far_part(hole)
    note = not far and (far_areas or far_trees or aside or past_tee)
    head = 700 if note else 520                                 # room for the title above the map, in game units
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
        if rad < tee_dist - 160:                # labelled where it crosses the line from the cup to the tee
            lx, lz = tx * rad / tee_dist, tz * rad / tee_dist
            labels.append(f'<text x="{lx:.0f}" y="{lz:.0f}" fill="#ddd" font-size="120" text-anchor="middle" '
                          f'dominant-baseline="central" stroke="#000" stroke-width="36" paint-order="stroke">'
                          f'{r * 50}</text>')
    lim = hole['limits']
    for x in (lim['min_x'], lim['max_x']):
        out.append(f'<line x1="{x}" y1="{z0}" x2="{x}" y2="{z1}" stroke="#c8c8c8" stroke-width="14" '
                   f'stroke-dasharray="120 80"/>')
    out.append(f'<line x1="{x0}" y1="{lim["min_z"]}" x2="{x1}" y2="{lim["min_z"]}" stroke="#c8c8c8" '
               f'stroke-width="14" stroke-dasharray="120 80"/>')
    for x, z in hole['trees']:
        out.append(f'<rect x="{x - TREE_HALF}" y="{z - TREE_HALF}" width="{2 * TREE_HALF}" height="{2 * TREE_HALF}"'
                   f' fill="#606000" stroke="#0ff" stroke-width="12"/>')
    out += labels
    out.append(f'<circle cx="{tx}" cy="{tz}" r="70" fill="#fff"/>'
               f'<text x="{tx + 110}" y="{tz + 50}" fill="#fff" font-size="150">tee, {hole["yards"]} yards</text>')
    out.append('<line x1="0" y1="0" x2="0" y2="-360" stroke="#fff" stroke-width="20"/>'
               '<path d="M0,-360 L220,-290 L0,-220Z" fill="#f00"/><circle cx="0" cy="0" r="40" fill="#fff"/>')
    out.append('</g>')
    title = (f'{NAMES[course]}, hole {hole["number"]}: par {hole["par"]}, {hole["yards"]} yards '
             f'({len(hole["trees"])} trees, {len(hole["areas"])} areas)')
    out.append(f'<text x="{x0 + 100}" y="{z0 - head + 220}" fill="#fff" font-size="190">{title}</text>')
    legend = [(t, KIND[t]) for t in (9, 7, 5, 1, 2, 6) if any(a['type'] == t for a in hole['areas'])]
    lx = x0 + 100
    for t, kind in legend:
        out.append(f'<rect x="{lx}" y="{z0 - head + 320}" width="130" height="130" '
                   f'fill="{hexrgb(mean_colour(t))}" stroke="#888" stroke-width="8"/>'
                   f'<text x="{lx + 170}" y="{z0 - head + 430}" fill="#ccc" font-size="130">{kind}</text>')
        lx += 170 + 80 * len(kind) + 120
    out.append(f'<text x="{lx}" y="{z0 - head + 430}" fill="#ccc" font-size="130">'
               f'green slope {hole["slope"][0]}, {hole["slope"][1]}</text>')
    if note:
        parts = []
        if far_areas or far_trees:
            zs = [z for a in far_areas for x, z in a['points']] + [z for x, z in far_trees]
            yards = (-max(zs) // UNITS_PER_YARD, -min(zs) // UNITS_PER_YARD)
            parts.append(f'the far rough, {yards[0]}-{yards[1]} yards behind the cup ({len(far_trees)} trees)')
        for x, z in aside:
            parts.append(f'a tree {abs(x) // UNITS_PER_YARD} yards {"right" if x > 0 else "left"}')
        if past_tee:
            yards = sorted((z - hole['tee'][1]) // UNITS_PER_YARD for x, z in past_tee)
            span = f'{yards[0]}' if len(yards) == 1 else f'{yards[0]}-{yards[-1]}'
            count = 'a tree' if len(yards) == 1 else f'{len(yards)} trees'
            parts.append(f'{count} {span} yards behind the tee')
        out.append(f'<text x="{x0 + 100}" y="{z0 - head + 600}" fill="#999" font-size="120">not shown: '
                   f'{"; ".join(parts)}</text>')
    out.append('</svg>')
    return '\n'.join(out) + '\n'


def png(hole, far):
    """The same map as a palette PNG, 2 pixels a yard (8 units a pixel), without text."""
    x0, z0, x1, z1 = frame(hole, far)
    k = 8
    w, h = (x1 - x0) // k + 1, (z1 - z0) // k + 1
    img = [bytearray([P_BG]) * w for _ in range(h)]

    def px(x, z):
        return (x - x0) / k, (z - z0) / k

    def fill_triangle(tri, c):
        pts = [px(*p) for p in tri]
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
            fill_triangle(tri, a['type'])
    for r in range(1, 12):
        rad = r * 50 * UNITS_PER_YARD / k
        cx, cy = px(0, 0)
        steps = int(2 * math.pi * rad)
        for i in range(steps):
            if r % 2 == 0 or (i // 8) % 2 == 0:
                a = 2 * math.pi * i / steps
                plot(round(cx + rad * math.cos(a)), round(cy + rad * math.sin(a)), P_RING)
    lim = hole['limits']
    for x in (lim['min_x'], lim['max_x']):
        c, _ = px(x, 0)
        for y in range(h):
            if (y // 10) % 2 == 0:
                plot(round(c), y, P_LIMIT)
    _, r = px(0, lim['min_z'])
    for x in range(w):
        if (x // 10) % 2 == 0:
            plot(x, round(r), P_LIMIT)
    for x, z in hole['trees']:
        rect(x - TREE_HALF, z - TREE_HALF, x + TREE_HALF, z + TREE_HALF, P_TREE_EDGE)
        rect(x - TREE_HALF + 12, z - TREE_HALF + 12, x + TREE_HALF - 12, z + TREE_HALF - 12, P_TREE)
    dot(*hole['tee'], 70 / k, P_TEE)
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
             'div{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start}img{height:420px}</style></head><body>',
             '<h1>Holed Out: hole maps</h1><p>From the original course files by tools/holemap.py;'
             ' docs/course_format.md describes the data.</p>']
    for disc, courses in DISCS.items():
        for course in courses:
            os.makedirs(os.path.join(out, course), exist_ok=True)
            holes = [parse(h) for h in course_holes(orig, disc, course)]
            index.append(f'<h2>{NAMES[course]}</h2><div>')
            for n, hole in enumerate(holes, 1):
                assert hole['number'] == n, f'{course} hole {n} says it is hole {hole["number"]}'
                assert hole['end'] <= 0x43E8, f'{course} hole {n} runs into &43E8'
                open(os.path.join(out, course, f'{n:02}.svg'), 'w').write(svg(course, hole, far))
                open(os.path.join(out, course, f'{n:02}.png'), 'wb').write(png(hole, far))
                index.append(f'<a href="{course}/{n:02}.svg"><img src="{course}/{n:02}.svg" '
                             f'title="{NAMES[course]} {n}"></a>')
            index.append('</div>')
            json.dump({'course': NAMES[course], 'holes': holes}, open(os.path.join(out, f'{course}.json'), 'w'),
                      indent=1)
            print(f'{NAMES[course]}: 18 holes, par {sum(h["par"] for h in holes)}, '
                  f'{sum(h["yards"] for h in holes)} yards')
    index.append('</body></html>')
    open(os.path.join(out, 'index.html'), 'w').write('\n'.join(index) + '\n')


if __name__ == '__main__':
    main()
