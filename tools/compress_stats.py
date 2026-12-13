#!/usr/bin/env python3
"""ZX02 sizes of the courses and code, extracted from the original discs.
usage: compress_stats.py ZX02 ORIGDIR   (ORIGDIR holds main/, extra1/, extra2/ from dfsextract.py)"""
import subprocess, os, sys, tempfile
zx02, orig = sys.argv[1], sys.argv[2]
def zx(data, pre=b''):
    with tempfile.TemporaryDirectory() as t:
        i, o = os.path.join(t, 'i'), os.path.join(t, 'o')
        open(i, 'wb').write(pre + data)
        args = [zx02, '-f'] + (['-p', str(len(pre))] if pre else [])
        subprocess.run(args + [i, o], check=True, capture_output=True)
        return os.path.getsize(o)
discs = {'main': ('CONE', 'PINE'), 'extra1': ('GLEN', 'EAGL'), 'extra2': ('DUNE', 'OWLE')}
tot = [0, 0, 0]
print(f'{"course":8}{"holes alone":>12}{"primed":>8}{"whole":>8}')
for d, cs in discs.items():
    for c in cs:
        a = b''.join(open(f'{orig}/{d}/{c}{n}', 'rb').read()[:0x1b00] for n in (1, 2))
        h = [a[i*768:(i+1)*768] for i in range(18)]
        r = [sum(zx(x) for x in h), sum(zx(h[i], h[i-1] if i else b'') for i in range(18)), zx(a)]
        tot = [x + y for x, y in zip(tot, r)]
        print(f'{c:8}{r[0]:12}{r[1]:8}{r[2]:8}')
print(f'{"total":8}{tot[0]:12}{tot[1]:8}{tot[2]:8}   (raw {6*18*768})')
code = 0
for f in ['C_CD', 'C_CB', 'SCREEN', '!BOOT', 'DRIVER', 'DRIVER2', 'spt', 'FFEE']:
    b = open(f'{orig}/main/{f}', 'rb').read(); z = zx(b); code += z
    print(f'{f:8}{len(b):7}{z:7}')
print(f'code total {code}')
