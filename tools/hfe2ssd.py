#!/usr/bin/env python3
"""Decode a single-sided FM (DFS) HxC HFE v1/v3 image to an .ssd, reporting sector problems."""
import struct, sys

REV = bytes(int(f'{i:08b}'[::-1], 2) for i in range(256))

def track_bits(d, off, ln, side, v3):
    raw = bytearray()
    for p in range(0, ln, 512):
        blk = d[off*512+p: off*512+p+512]
        raw += blk[side*256:side*256+256]
    raw = raw[:ln//2]
    bits = []
    i = 0
    while i < len(raw):
        b = REV[raw[i]]
        if v3 and (b & 0xf0) == 0xf0:
            op = b
            if op == 0xf0 or op == 0xf1: i += 1; continue
            if op == 0xf2: i += 2; continue
            if op == 0xf3:
                n = raw[i+1]; b2 = REV[raw[i+2]]
                bits += [(b2 >> (7-k)) & 1 for k in range(n, 8)]
                i += 3; continue
            if op == 0xf4: bits += [0]*8; i += 1; continue
        bits += [(b >> (7-k)) & 1 for k in range(8)]
        i += 1
    return bits

def fm_marks(cells):
    # interleave clock/data: return dict pattern->(clock,data)
    def enc(c, dd):
        out = []
        for k in range(7, -1, -1):
            out += [(c >> k) & 1, (dd >> k) & 1]
        return out
    return {name: enc(0xC7, v) for name, v in (('id', 0xFE), ('data', 0xFB), ('ddata', 0xF8))}

def read_bytes(cells, pos, n):
    out = bytearray()
    for j in range(n):
        v = 0
        for k in range(8):
            v = (v << 1) | cells[pos + j*16 + k*2 + 1]
        out.append(v)
    return out

def crc16(data, crc=0xffff):
    for b in data:
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) & 0xffff if crc & 0x8000 else (crc << 1) & 0xffff
    return crc

def decode(path, out):
    d = open(path, 'rb').read()
    sig = d[:8]
    v3 = sig == b'HXCHFEV3'
    ntracks, nsides, enc = d[9], d[10], d[11]
    tlo = struct.unpack('<H', d[18:20])[0]
    lut = d[tlo*512: tlo*512 + ntracks*4]
    ssd = bytearray(80*10*256)
    problems = []
    maxtrack = 0
    for t in range(ntracks):
        off, ln = struct.unpack('<HH', lut[t*4:t*4+4])
        bits = track_bits(d, off, ln, 0, v3)
        found = {}
        for phase in (0, 1):
            cells = bits[phase::2]
            cells2 = cells + cells[:4000]  # wrap
            marks = fm_marks(cells2)
            s = ''.join(map(str, cells2))
            idp = ''.join(map(str, marks['id']))
            pos = s.find(idp)
            while pos >= 0 and pos < len(cells):
                hdr = read_bytes(cells2, pos, 7)
                if crc16(hdr[:5]) == (hdr[5] << 8 | hdr[6]):
                    C, H, R, N = hdr[1:5]
                    # find data mark within ~ 50 bytes
                    for dm in ('data', 'ddata'):
                        dp = s.find(''.join(map(str, marks[dm])), pos + 7*16, pos + 60*16)
                        if dp >= 0:
                            size = 128 << N
                            if dp + (size+3)*16 > len(cells2): break
                            blk = read_bytes(cells2, dp, size + 3)
                            ok = crc16(blk[:size+1]) == (blk[size+1] << 8 | blk[size+2])
                            key = (C, R)
                            if key not in found or (ok and not found[key][1]):
                                found[key] = (bytes(blk[1:size+1]), ok, N, dm, C, H)
                            break
                pos = s.find(idp, pos + 16)
            if found: break
        secs = sorted(found)
        if not secs:
            continue
        for (C, R), (data, ok, N, dm, CC, HH) in found.items():
            if not ok or N != 1 or C != t or R > 9 or dm != 'data':
                problems.append(f'track {t}: C={C} H={HH} R={R} N={N} ok={ok} mark={dm}')
            if C == t and R <= 9 and N == 1:
                ssd[(t*10+R)*256:(t*10+R+1)*256] = data
                maxtrack = max(maxtrack, t)
        rs = sorted(r for (c, r) in found if c == t)
        if rs != list(range(10)):
            problems.append(f'track {t}: sectors {rs}')
    open(out, 'wb').write(ssd[:(maxtrack+1)*2560])
    return problems

if __name__ == '__main__':
    for p in decode(sys.argv[1], sys.argv[2]):
        print(p)
