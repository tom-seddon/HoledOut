#!/usr/bin/env python3
import sys, json, re, bisect
d = json.load(open(sys.argv[1])); prof = dict(d['prof'])
labs = sorted({int(m.group(1), 16) for m in (re.match(r'^\.\w*_([0-9A-F]{4})', l) for l in open(sys.argv[2])) if m})
def lab(pc):
    i = bisect.bisect_right(labs, pc) - 1
    return f'{labs[i]:04X}' if i >= 0 else 'low'
tot = sum(prof.values()); by = {}
for k, c in prof.items():
    if k == 0x20000: n = 'IRQ'
    elif k == 0x20001: n = 'NMI'
    elif k >= 0x10000: n = f'ROM<-{k-0x10000:04X}'
    else: n = lab(k)
    by[n] = by.get(n, 0) + c
print(f'total {tot/2e6:.2f}s (draw {d["t"]/2e6:.2f}s)')
for k, c in sorted(by.items(), key=lambda x: -x[1])[:int(sys.argv[3]) if len(sys.argv) > 3 else 40]:
    print(f'{k:12} {c/2e6:7.3f}s {100*c/tot:5.1f}%')
