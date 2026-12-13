#!/usr/bin/env python3
"""Generate one beebasm source for two builds of the same program (C.CD for the Model B, C.CB for the Master),
aligned instruction by instruction: what they share once, what differs under IF MASTER ... ELSE ... ENDIF.

usage: mkmerged.py OUT.6502 ORIGDIR

Labels are named by their C.CD address (Lxxxx); a place only C.CB has is Mxxxx (its C.CB address). Each version's
references must land on the same name in both, or they're reported: those are addresses that wouldn't follow the code
if it moved."""
import sys, os, difflib
sys.path.insert(0, os.path.dirname(__file__))
from m6502 import OSNAMES, OPS, load_image, trace, branch_target

ZP_FORMS = {(mn, mode) for mn, mode in OPS.values() if mode in ('zp', 'zpx', 'zpy')}
SHRINK = {'abs': 'zp', 'abx': 'zpx', 'aby': 'zpy'}
REFMODES = ('rel', 'abs', 'abx', 'aby', 'ind')
ENTRIES = [0x7C8, 0x7E0, 0x1143]
DRIVER = (0x426, 0x7FE, 0x7C8)

# What tracing from the entries doesn't find, by version (C.CD address, C.CB address):
# unreachable code that still holds addresses
DEAD_CODE = [(0x1C08, 0x1BE9)]
# tables of 16-bit addresses: (C.CD address, C.CB address, entries)
WORD_TABLES = [
    (0x3BEB, 0x3BD8, 7),    # sprite addresses, low parts (in spt and C.CD)
    (0x3BF9, 0x3BE6, 7),    # sprite addresses, other parts
    (0x3C8B, 0x3C78, 18),   # messages, printed by &1116
    (0x4050, None, 1),      # C.CD's OSFILE block for loading a hole: the file name's address
]

class Version:
    def __init__(self, orig, main_file, which):
        size = os.path.getsize(f'{orig}/{main_file}')
        self.files = [f'{orig}/{main_file}@1100', f'{orig}/spt@900', f'{orig}/DRIVER@426']
        self.mem, self.loaded = load_image(self.files)
        dead = [d[which] for d in DEAD_CODE if d[which] is not None]
        self.code, self.labels, self.xrefs = trace(self.mem, self.loaded, ENTRIES + dead)
        self.main = (0x1100, 0x1100 + size, 0xFFFF)
        self.sections = [DRIVER, self.main]
        words = set()
        for t in WORD_TABLES:
            if t[which] is not None: words |= {t[which] + 2 * i for i in range(t[2])}
        # items: the linear walk; kind I (instruction), W (address word) or B (data byte)
        self.items = []; self.owner = {}; self.kind = {}; self.sz = {}
        for lo, hi, _ in self.sections:
            pc = lo
            while pc < hi:
                c = self.code.get(pc)
                if pc in words: k, n = 'W', 2
                elif c and pc + c[3] < hi: k, n = 'I', c[3] + 1
                else: k, n = 'B', 1
                self.items.append(pc); self.kind[pc] = k; self.sz[pc] = n
                for i in range(n): self.owner[pc + i] = pc
                pc += n
        # LDX #lo : LDY #hi (or the other way round) making an address inside the sections, as for an OS call's
        # parameter block or a string to print
        self.pair = {}
        for pc in self.items:
            if self.kind[pc] != 'I' or self.kind.get(pc + 2) != 'I': continue
            a, b = self.code[pc], self.code[pc + 2]
            if a[1] != 'imm' or b[1] != 'imm': continue
            if (a[0], b[0]) == ('LDX', 'LDY'): t = a[2] | b[2] << 8
            elif (a[0], b[0]) == ('LDY', 'LDX'): t = b[2] | a[2] << 8
            else: continue
            if self.inside(t) and t >= 0x1100:
                lo_pc, hi_pc = (pc, pc + 2) if a[0] == 'LDX' else (pc + 2, pc)
                self.pair[lo_pc] = (t, 'LO', hi_pc); self.pair[hi_pc] = (t, 'HI', lo_pc)
        # LDA #p : STA x : LDA #q : STA x+1 (or x-1): a pointer or vector being set
        for i in range(len(self.items) - 3):
            q = self.items[i:i + 4]
            if not all(self.kind[x] == 'I' for x in q): continue
            c = [self.code[x] for x in q]
            if not (c[0][:2] == ('LDA', 'imm') and c[2][:2] == ('LDA', 'imm') and c[1][0] == 'STA' and c[3][0] == 'STA'
                    and c[1][1] in ('zp', 'abs') and c[3][1] in ('zp', 'abs')): continue
            if c[3][2] == c[1][2] + 1: lo_pc, hi_pc = q[0], q[2]
            elif c[3][2] == c[1][2] - 1: lo_pc, hi_pc = q[2], q[0]
            else: continue
            t = self.code[lo_pc][2] | self.code[hi_pc][2] << 8
            if self.inside(t) and t >= 0x1100 and lo_pc not in self.pair and hi_pc not in self.pair:
                self.pair[lo_pc] = (t, 'LO', hi_pc); self.pair[hi_pc] = (t, 'HI', lo_pc)

    def isins(self, pc): return self.kind.get(pc) == 'I'
    def size(self, pc): return self.sz[pc]
    def word(self, pc): return self.mem[pc] | self.mem[pc + 1] << 8

    def section_end(self, pc):
        for lo, hi, _ in self.sections:
            if lo <= pc < hi: return hi
        return None

    def inside(self, t): return self.section_end(t) is not None

    def target(self, pc):
        k = self.kind.get(pc)
        if k == 'W':
            t = self.word(pc); return t if self.inside(t) else None
        if k != 'I': return None
        if pc in self.pair: return self.pair[pc][0]
        mn, mode, v, n = self.code[pc]
        if mode not in REFMODES: return None
        t = branch_target(pc, v) if mode == 'rel' else v
        return t if self.inside(t) else None

    def token(self, pc):
        k = self.kind[pc]
        if k == 'B': return ('B', self.mem[pc])
        if k == 'W': return ('W', 'R' if self.target(pc) is not None else self.word(pc))
        mn, mode, v, n = self.code[pc]
        return (mn, mode, 'R' if self.target(pc) is not None else v)

def main():
    out_path, orig = sys.argv[1], sys.argv[2]
    cd = Version(orig, 'C_CD', 0); cb = Version(orig, 'C_CB', 1)
    tcd = [cd.token(p) for p in cd.items]; tcb = [cb.token(p) for p in cb.items]
    sm = difflib.SequenceMatcher(None, tcb, tcd, autojunk=False)
    ops = sm.get_opcodes()
    # byte-level correspondence C.CD address -> C.CB address, from the shared runs
    d2b = {}; b2d = {}
    for op, b1, b2, d1, d2 in ops:
        if op != 'equal': continue
        for i in range(b2 - b1):
            pb, pd = cb.items[b1 + i], cd.items[d1 + i]
            n = cd.size(pd)
            for k in range(n): d2b[pd + k] = pb + k; b2d[pb + k] = pd + k

    # Label names. A C.CD address's name is L + its (instruction start) address. A C.CB address that corresponds
    # to a C.CD one (in a shared run) has that name; otherwise it takes a name from a shared instruction that refers to
    # it (an alias), or failing that M + its own address.
    problems = []
    cd_named = {}            # C.CD address -> name, for every label C.CD defines
    cb_alias = {}            # unshared C.CB address -> name
    refname = {}             # (ver, pc) -> operand text
    demoted = set()          # C.CD pcs of shared instructions whose targets don't correspond: emitted per version
    def split(v, t):
        o = v.owner.get(t, t); return o, t - o
    def cdname(t):
        o, k = split(cd, t); cd_named[o] = f'L{o:04X}'; return cd_named[o] + (f'+{k}' if k else '')
    def cbname(t):
        o, k = split(cb, t)
        if o in b2d: nm = cdname(b2d[o])
        elif o in cb_alias: nm = cb_alias[o]
        else: nm = cb_alias.setdefault(o, f'M{o:04X}')
        return nm.split('+')[0] + (f'+{k}' if k else '')
    shared_pairs = []
    for op, b1, b2, d1, d2 in ops:
        if op == 'equal':
            for i in range(b2 - b1):
                pb, pd = cb.items[b1 + i], cd.items[d1 + i]
                if cd.target(pd) is not None: shared_pairs.append((pd, pb))
    # an LDX #/LDY # pair in both versions whose values don't follow the code isn't an address: a constant
    for pd, pb in shared_pairs:
        if pd in cd.pair and pb in cb.pair:
            td, tb = cd.target(pd), cb.target(pb)
            (od, kd), (ob, kb) = split(cd, td), split(cb, tb)
            if d2b.get(od) != ob or kd != kb:
                print(f'  not an address: {"LDX/LDY" if 1 else ""} pair at {pd:04X}/{pb:04X} = &{td:04X}')
                for v, q in ((cd, pd), (cb, pb)):
                    other = v.pair[q][2]
                    v.pair.pop(q, None); v.pair.pop(other, None)
    shared_pairs = [(pd, pb) for pd, pb in shared_pairs if cd.target(pd) is not None]
    # first the aliases: shared instructions whose C.CD target is outside the shared runs name the C.CB target
    for pd, pb in shared_pairs:
        td, tb = cd.target(pd), cb.target(pb)
        (od, kd), (ob, kb) = split(cd, td), split(cb, tb)
        if od not in d2b and ob not in b2d and kd == kb:
            nm = f'L{od:04X}'
            if cb_alias.setdefault(ob, nm) != nm: demoted.add(pd)
    for pd, pb in shared_pairs:
        if pd in demoted: continue
        td, tb = cd.target(pd), cb.target(pb)
        if cdname(td) != cbname(tb):
            demoted.add(pd)
            problems.append(f'shared {pd:04X}/{pb:04X} refers to {td:04X}/{tb:04X}, which don\'t correspond: per version')
    for pd, pb in shared_pairs:
        if pd in demoted:
            refname[('cd', pd)] = cdname(cd.target(pd)); refname[('cb', pb)] = cbname(cb.target(pb))
        else:
            refname[('cd', pd)] = refname[('cb', pb)] = cdname(cd.target(pd))
    for op, b1, b2, d1, d2 in ops:
        if op == 'equal': continue
        for pd in cd.items[d1:d2]:
            if cd.target(pd) is not None: refname[('cd', pd)] = cdname(cd.target(pd))
        for pb in cb.items[b1:b2]:
            if cb.target(pb) is not None: refname[('cb', pb)] = cbname(cb.target(pb))
    for e in ENTRIES: cdname(e)
    # where each version defines its labels
    names = {'cd': dict(cd_named), 'cb': {}}
    for od, nm in cd_named.items():
        if od in d2b: names['cb'][d2b[od]] = nm
    for ob, nm in cb_alias.items():
        if ob in names['cb'] and names['cb'][ob] != nm: problems.append(f'C.CB {ob:04X} named {names["cb"][ob]} and {nm}')
        names['cb'].setdefault(ob, nm)
    # a name C.CB uses must be defined in C.CB
    used = {r.split('+')[0] for (ver, _), r in refname.items() if ver == 'cb'}
    missing = used - set(names['cb'].values())
    if missing: problems.append('C.CB uses undefined ' + ' '.join(sorted(missing)))

    def operand(v, ver, pc):
        mn, mode, val, n = v.code[pc]
        rn = refname.get((ver, pc))
        if rn and pc in v.pair: s = f'{v.pair[pc][1]}({rn})'
        elif rn: s = rn
        elif mode in ('abs', 'abx', 'aby', 'ind') and val in OSNAMES: s = OSNAMES[val]
        elif mode == 'rel': s = f'&{branch_target(pc, val):04X}'
        elif mode in ('imm', 'zp', 'zpx', 'zpy', 'izx', 'izy'): s = f'&{val:02X}'
        else: s = f'&{val:04X}'
        return {'imp': '', 'acc': 'A', 'imm': f'#{s}', 'zp': s, 'zpx': f'{s},X', 'zpy': f'{s},Y', 'izx': f'({s},X)',
                'izy': f'({s}),Y', 'rel': s, 'abs': s, 'abx': f'{s},X', 'aby': f'{s},Y', 'ind': f'({s})'}[mode]

    def emit_items(v, ver, plist, w, both_addr=None):
        """Emit items; both_addr(pc) gives the comment's address text."""
        i = 0
        while i < len(plist):
            pc = plist[i]
            nm = names[ver].get(pc)
            if nm: w(f'.{nm}')
            if v.kind[pc] == 'W':
                rn = refname.get((ver, pc))
                val = v.word(pc)
                w(f'    EQUW {rn or f"&{val:04X}":28}\\ {both_addr(pc)} {val & 255:02X} {val >> 8:02X}')
                i += 1
            elif v.isins(pc):
                mn, mode, val, n = v.code[pc]
                bs = ' '.join(f'{v.mem[pc+k]:02X}' for k in range(n + 1))
                if mode in SHRINK and val < 0x100 and (mn, SHRINK[mode]) in ZP_FORMS:
                    w(f'    EQUB &{v.mem[pc]:02X}:EQUW &{val:04X}{"":14}\\ {both_addr(pc)} {mn} &{val:04X} (absolute)')
                else:
                    ins = f'{mn} {operand(v, ver, pc)}'.rstrip()
                    w(f'    {ins:33}\\ {both_addr(pc)} {bs}')
                i += 1
            else:
                bs = [pc]; i += 1
                while i < len(plist) and len(bs) < 16 and v.kind[plist[i]] == 'B' and plist[i] not in names[ver]:
                    bs.append(plist[i]); i += 1
                txt = ''.join(chr(v.mem[p]) if 32 <= v.mem[p] < 127 else '.' for p in bs)
                w(f'    EQUB {",".join(f"&{v.mem[p]:02X}" for p in bs):70} \\ {both_addr(pc)} {txt}')

    out = []; w = out.append
    w('\\ Holed Out: C.CD (Model B, MASTER=FALSE) and C.CB (Master, MASTER=TRUE), and DRIVER.')
    w('\\ Generated by tools/mkmerged.py from the original files; edit freely from here on.')
    w('\\ Comments give the address in C.CD / C.CB and the original bytes.\n')
    for addr, nm in sorted(OSNAMES.items()):
        w(f'{nm} = &{addr:04X}')
    w('')
    addr2 = lambda pd: f'{pd:04X}/{d2b[pd]:04X}' if pd in d2b else f'{pd:04X}'
    cbaddr = lambda pb: f'----/{pb:04X}'
    cdaddr = lambda pd: f'{pd:04X}/----'
    section_of = lambda pd: 0 if pd < 0x1100 else 1
    cur = None
    for op, b1, b2, d1, d2 in ops:
        # section starts happen in shared runs (DRIVER is the same in both); split runs at them
        if op == 'equal':
            for i, pd in enumerate(cd.items[d1:d2]):
                s = section_of(pd)
                if s != cur:
                    if cur is not None: close_section(w, cur, cd)
                    open_section(w, s, cd); cur = s
                if pd in demoted:
                    pb = cb.items[b1 + i]
                    nm = names['cd'].get(pd)
                    if nm: w(f'.{nm}')
                    names['cd'].pop(pd, None); names['cb'].pop(pb, None)
                    w('IF MASTER'); emit_items(cb, 'cb', [pb], w, cbaddr)
                    w('ELSE'); emit_items(cd, 'cd', [pd], w, cdaddr); w('ENDIF')
                    if nm: names['cd'][pd] = nm
                else:
                    emit_items(cd, 'cd', [pd], w, addr2)
        else:
            w('IF MASTER')
            emit_items(cb, 'cb', cb.items[b1:b2], w, cbaddr)
            w('ELSE')
            emit_items(cd, 'cd', cd.items[d1:d2], w, cdaddr)
            w('ENDIF')
    close_section(w, cur, cd)
    # merge consecutive single-item EQUB lines in shared runs
    open(out_path, 'w').write(join_equbs(out) + '\n')
    for ver, v in (('C.CD', cd), ('C.CB', cb)):
        for pc, (t, part, other) in sorted(v.pair.items()):
            if part == 'LO': print(f'  address pair in {ver} at {pc:04X}/{other:04X}: &{t:04X}')
    nd = sum(1 for o in ops if o[0] != 'equal')
    print(f'{len(cd.code)}/{len(cb.code)} instructions, {nd} differing runs, {len(problems)} problems')
    for p in problems: print(' ', p)

def open_section(w, s, cd):
    w('\\ ' + '-' * 110)
    if s == 0:
        w('ORG &0426\n.driver_start')
    else:
        w('ORG &1100\n.main_start')

def close_section(w, s, cd):
    if s == 0:
        w('.driver_end')
        w('IF NOT(MASTER)\n    SAVE "DRIVER", driver_start, driver_end, L07C8\nENDIF\n')
    else:
        w('.main_end')
        w('IF MASTER\n    SAVE "C.CB", main_start, main_end, &FFFF\nELSE\n    SAVE "C.CD", main_start, main_end, &FFFF\nENDIF\n')

def join_equbs(lines):
    """Join runs of EQUB lines (single bytes from the shared runs) into lines of up to 16 bytes."""
    import re
    out = []; acc = []; first = None
    pat = re.compile(r'^    EQUB ((?:&[0-9A-F]{2},?)+)\s+\\ (\S+) (.*)$')
    def flush():
        nonlocal acc, first
        if acc:
            txt = ''.join(chr(int(b[1:], 16)) if 32 <= int(b[1:], 16) < 127 else '.' for b in acc)
            out.append(f'    EQUB {",".join(acc):70} \\ {first} {txt}')
        acc = []; first = None
    for l in lines:
        m = pat.match(l)
        if m and '(' not in l:
            bs = m.group(1).rstrip(',').split(',')
            if len(acc) + len(bs) > 16: flush()
            if first is None: first = m.group(2)
            acc += bs
        else:
            flush(); out.append(l)
    flush()
    return '\n'.join(out)

main()
