#!/usr/bin/env python3
"""Recursive-descent 6502 disassembler over a 64K image built from files.
usage: trace6502.py OUT.lst --file PATH@ADDR ... --entry ADDR ... [--range LO-HI]"""
import sys, argparse, os
sys.path.insert(0, os.path.dirname(__file__))
from dis6502 import OPS, MODES, fmt

OSNAMES = {0xFFEE:'OSWRCH',0xFFF4:'OSBYTE',0xFFF1:'OSWORD',0xFFF7:'OSCLI',0xFFDD:'OSFILE',0xFFE3:'OSASCI',
           0xFFE0:'OSRDCH',0xFFE7:'OSNEWL',0xFFD1:'OSGBPB',0xFFCE:'OSFIND',0xFFD7:'OSBGET',0xFFDA:'OSARGS',0xFFD4:'OSBPUT'}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out'); ap.add_argument('--file', action='append', default=[])
    ap.add_argument('--entry', action='append', default=[]); ap.add_argument('--range', default=None)
    ap.add_argument('--labels', default=None)
    ap.add_argument('--no-vectors', action='store_true', help="don't follow LDA #/STA &02xx vector hooks")
    a = ap.parse_args()
    mem = bytearray(65536); loaded = bytearray(65536)
    for f in a.file:
        p, ad = f.rsplit('@', 1); ad = int(ad, 16); d = open(p, 'rb').read()
        mem[ad:ad+len(d)] = d; loaded[ad:ad+len(d)] = b'\1'*len(d)
    lo, hi = (int(x, 16) for x in a.range.split('-')) if a.range else (0, 0xffff)
    names = {}
    if a.labels:
        for line in open(a.labels):
            line = line.split('#')[0].split()
            if len(line) >= 2: names[int(line[0], 16)] = line[1]
    code = {}; labels = {}; xrefs = {}
    todo = [int(e, 16) for e in a.entry]
    for e in todo: labels[e] = 'entry'
    def vector_hooks():
        # LDA #lo : STA &02vv : LDA #hi : STA &02vv+1, as code that points an OS vector at a handler does
        found = []
        for pc, (mn, mode, v, n) in code.items():
            if mn != 'LDA' or mode != 'imm': continue
            i2 = code.get(pc + 2); i3 = code.get(pc + 5); i4 = code.get(pc + 7)
            if not (i2 and i3 and i4): continue
            if (i2[0], i2[1], i3[0], i3[1], i4[0], i4[1]) != ('STA', 'abs', 'LDA', 'imm', 'STA', 'abs'): continue
            if 0x200 <= i2[2] < 0x236 and i4[2] == i2[2] + 1:
                found.append(v | i3[2] << 8)
        return found
    while True:
      while todo:
          pc = todo.pop()
          while lo <= pc <= hi and loaded[pc] and pc not in code:
              b = mem[pc]
              if b not in OPS: break
              mn, mode = OPS[b]; n = MODES[mode]
              v = mem[pc+1] if n == 1 else (mem[pc+1] | mem[pc+2] << 8 if n == 2 else 0)
              code[pc] = (mn, mode, v, n)
              nxt = pc + 1 + n
              if mode == 'rel':
                  t = (pc + 2 + (v - 256 if v >= 128 else v)) & 0xffff
                  labels.setdefault(t, 'L'); xrefs.setdefault(t, []).append(pc); todo.append(t)
              if mn == 'JSR' or (mn == 'JMP' and mode == 'abs'):
                  labels.setdefault(v, 'S' if mn == 'JSR' else 'L'); xrefs.setdefault(v, []).append(pc); todo.append(v)
              if mode in ('abs','abx','aby') and mn not in ('JSR','JMP'):
                  xrefs.setdefault(v, []).append(pc)
              if mn in ('RTS','RTI','BRK') or mn == 'JMP': break
              pc = nxt
      new = [] if a.no_vectors else [t for t in vector_hooks() if t not in code and t not in labels and loaded[t]]
      if not new: break
      for t in new: labels[t] = 'entry'
      todo += new
    def lab(t):
        if t in names: return names[t]
        if t in OSNAMES: return OSNAMES[t]
        return None
    with open(a.out, 'w') as o:
        pc = lo
        while pc <= hi:
            if not loaded[pc]: pc += 1; continue
            if pc in code:
                mn, mode, v, n = code[pc]
                s = fmt(mn, mode, v, pc)
                t = (pc + 2 + (v - 256 if v >= 128 else v)) & 0xffff if mode == 'rel' else v
                ln = lab(t) if mode in ('rel','abs','abx','aby','ind') else None
                if ln: s += f'   ; {ln}'
                head = ''
                if pc in labels or pc in names:
                    refs = xrefs.get(pc, [])
                    head = f'\n.{names.get(pc, "")}_{pc:04X}' + (f'   ; from {",".join(f"{r:04X}" for r in refs[:8])}' if refs else '') + '\n'
                o.write(head + f'{pc:04X}  {" ".join(f"{mem[pc+i]:02X}" for i in range(n+1)):9}  {s}\n')
                pc += n + 1
            else:
                st = pc; bs = []
                while pc <= hi and loaded[pc] and pc not in code and len(bs) < 16:
                    bs.append(mem[pc]); pc += 1
                    if pc in labels: break
                txt = ''.join(chr(c) if 32 <= c < 127 else '.' for c in bs)
                refs = xrefs.get(st, [])
                r = f'   ; ref {",".join(f"{x:04X}" for x in refs[:6])}' if refs else ''
                o.write(f'{st:04X}  .byte {",".join(f"{c:02X}" for c in bs):47} {txt}{r}\n')
    print(f'{len(code)} instructions traced')
main()
