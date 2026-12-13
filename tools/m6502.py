"""Shared 6502 analysis: build a memory image from files, and trace code from entry points."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from dis6502 import OPS, MODES, fmt

OSNAMES = {0xFFEE: 'OSWRCH', 0xFFF4: 'OSBYTE', 0xFFF1: 'OSWORD', 0xFFF7: 'OSCLI', 0xFFDD: 'OSFILE',
           0xFFE3: 'OSASCI', 0xFFE0: 'OSRDCH', 0xFFE7: 'OSNEWL', 0xFFD1: 'OSGBPB', 0xFFCE: 'OSFIND',
           0xFFD7: 'OSBGET', 0xFFDA: 'OSARGS', 0xFFD4: 'OSBPUT'}

def load_image(files):
    """files: iterable of 'PATH@HEXADDR'. Returns (mem, loaded), two 64K bytearrays."""
    mem = bytearray(65536); loaded = bytearray(65536)
    for f in files:
        p, ad = f.rsplit('@', 1); ad = int(ad, 16); d = open(p, 'rb').read()
        mem[ad:ad+len(d)] = d; loaded[ad:ad+len(d)] = b'\1' * len(d)
    return mem, loaded

def branch_target(pc, v):
    return (pc + 2 + (v - 256 if v >= 128 else v)) & 0xffff

def trace(mem, loaded, entries, lo=0, hi=0xffff, vectors=True):
    """Recursive descent from entries. Returns code {pc: (mn, mode, operand, nbytes)}, labels {addr: kind},
    xrefs {addr: [pc...]}. With vectors, code that points an OS vector (&200-&235) at a handler with
    LDA #lo : STA &02vv : LDA #hi : STA &02vv+1 has the handler traced too."""
    code = {}; labels = {}; xrefs = {}
    todo = list(entries)
    for e in todo: labels[e] = 'entry'
    def vector_hooks():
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
                if mode == 'rel':
                    t = branch_target(pc, v)
                    labels.setdefault(t, 'L'); xrefs.setdefault(t, []).append(pc); todo.append(t)
                if mn == 'JSR' or (mn == 'JMP' and mode == 'abs'):
                    labels.setdefault(v, 'S' if mn == 'JSR' else 'L'); xrefs.setdefault(v, []).append(pc); todo.append(v)
                if mode in ('abs', 'abx', 'aby', 'ind') and mn not in ('JSR', 'JMP'):
                    xrefs.setdefault(v, []).append(pc)
                if mn in ('RTS', 'RTI', 'BRK') or mn == 'JMP': break
                pc += 1 + n
        new = [t for t in vector_hooks() if t not in code and loaded[t]] if vectors else []
        if not new: break
        for t in new: labels[t] = 'entry'
        todo += new
    return code, labels, xrefs
