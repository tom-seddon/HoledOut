#!/usr/bin/env python3
"""Extract DFS files to a directory, with .inf files. Skips entries that run off the image."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from dfscat import cat
img, outdir = sys.argv[1], sys.argv[2]
d = open(img, 'rb').read()
os.makedirs(outdir, exist_ok=True)
t, b, s, fs = cat(d)
for name, load, exe, ln, st, locked in fs:
    data = d[st*256: st*256+ln]
    if len(data) != ln:
        print('skip', name, 'runs off image'); continue
    fn = name.replace('$.', '').replace('.', '_') if not name.startswith('$.') else name[2:]
    fn = fn or 'NONAME'
    open(os.path.join(outdir, fn), 'wb').write(data)
    open(os.path.join(outdir, fn + '.inf'), 'w').write(f'{name} {load:06X} {exe:06X} {ln:06X}{" L" if locked else ""}\n')
