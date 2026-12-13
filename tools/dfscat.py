#!/usr/bin/env python3
"""Print a DFS catalogue: name, load, exec, length, start sector."""
import sys
def cat(d):
    title = (d[0:8] + d[256:260]).rstrip(b'\0 ').decode('latin1')
    n = d[256+5] // 8
    boot = (d[256+6] >> 4) & 3
    sectors = d[256+7] | ((d[256+6] & 3) << 8)
    files = []
    for i in range(n):
        e = d[8+i*8:16+i*8]; m = d[256+8+i*8:256+16+i*8]
        name = e[:7].decode('latin1').rstrip()
        dr = chr(e[7] & 0x7f); locked = bool(e[7] & 0x80)
        hi = m[6]
        load = m[0] | m[1] << 8 | ((hi >> 2) & 3) << 16
        exe = m[2] | m[3] << 8 | ((hi >> 6) & 3) << 16
        ln = m[4] | m[5] << 8 | ((hi >> 4) & 3) << 16
        st = m[7] | (hi & 3) << 8
        # top bits 11 mean an I/O processor address, &FFFFxxxx
        if load & 0x30000 == 0x30000: load = 0xffff0000 | load & 0xffff
        if exe & 0x30000 == 0x30000: exe = 0xffff0000 | exe & 0xffff
        files.append((dr + '.' + name, load, exe, ln, st, locked))
    return title, boot, sectors, files
if __name__ == '__main__':
    for p in sys.argv[1:]:
        d = open(p, 'rb').read()
        t, b, s, fs = cat(d)
        print(f'== {p}\n   title={t!r} opt4={b} sectors={s}')
        for f in sorted(fs, key=lambda f: f[4]):
            print(f'   {f[0]:10} {f[1]:08X} {f[2]:08X} {f[3]:06X} sec={f[4]:03X} {"L" if f[5] else ""}')
