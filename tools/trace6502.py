#!/usr/bin/env python3
"""Recursive-descent 6502 disassembly listing over a 64K image built from files.
usage: trace6502.py OUT.lst --file PATH@ADDR ... --entry ADDR ... [--range LO-HI] [--no-vectors]"""
import sys, argparse, os
sys.path.insert(0, os.path.dirname(__file__))
from m6502 import OSNAMES, load_image, trace, branch_target, fmt

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--file', action='append', default=[])
    ap.add_argument('--entry', action='append', default=[]); ap.add_argument('--range', default=None)
    ap.add_argument('--no-vectors', action='store_true', help="don't follow LDA #/STA &02xx vector hooks")
    a = ap.parse_args()
    mem, loaded = load_image(a.file)
    lo, hi = (int(x, 16) for x in a.range.split('-')) if a.range else (0, 0xffff)
    code, labels, xrefs = trace(mem, loaded, [int(e, 16) for e in a.entry], lo, hi, not a.no_vectors)
    with open(a.out, 'w') as o:
        pc = lo
        while pc <= hi:
            if not loaded[pc]: pc += 1; continue
            if pc in code:
                mn, mode, v, n = code[pc]
                s = fmt(mn, mode, v, pc)
                t = branch_target(pc, v) if mode == 'rel' else v
                if mode in ('rel', 'abs', 'abx', 'aby', 'ind') and t in OSNAMES: s += f'   ; {OSNAMES[t]}'
                head = ''
                if pc in labels:
                    refs = sorted(xrefs.get(pc, []))
                    head = f'\n._{pc:04X}' + (f'   ; from {",".join(f"{r:04X}" for r in refs[:8])}' if refs else '') + '\n'
                o.write(head + f'{pc:04X}  {" ".join(f"{mem[pc+i]:02X}" for i in range(n+1)):9}  {s}\n')
                pc += n + 1
            else:
                st = pc; bs = []
                while pc <= hi and loaded[pc] and pc not in code and len(bs) < 16:
                    bs.append(mem[pc]); pc += 1
                    if pc in labels: break
                txt = ''.join(chr(c) if 32 <= c < 127 else '.' for c in bs)
                refs = sorted(xrefs.get(st, []))
                r = f'   ; ref {",".join(f"{x:04X}" for x in refs[:6])}' if refs else ''
                o.write(f'{st:04X}  .byte {",".join(f"{c:02X}" for c in bs):47} {txt}{r}\n')
    print(f'{len(code)} instructions traced')
main()
