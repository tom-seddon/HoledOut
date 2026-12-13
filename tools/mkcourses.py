#!/usr/bin/env python3
"""The course files (src/layout.6502 says how the game uses them): for each of the six courses, COURSE_SPLIT files
of its holes, each one ZX02 stream followed by the unpacking code (src/course.6502, assembled with the same
COURSE_SPLIT). The stream is placed to end where the code starts, which must leave it room to unpack in place, and
the code is told where it starts.

usage: mkcourses.py ZX02 COURSE COURSE_SYMBOLS ORIGDIR OUTDIR
  ZX02            the compressor (build/zx02/zx02)
  COURSE          src/course.6502 assembled (its file COURSE), with --symbols COURSE_SYMBOLS
  ORIGDIR         the original discs' files (main/, extra1/, extra2/, from dfsextract.py)
  OUTDIR          gets H_NAMEn and H_NAMEn.inf for each course NAME (its first four letters) and file n, catalogue
                  name H.NAMEn"""
import importlib, json, os, sys, types

# The kit's dfs (compress, in_place_delta) and its codecs, without the package's __init__, which loads its art tools
# and so wants PIL.
KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'submodules', 'beeb-port-kit', 'py', 'beeb_port_kit')
sys.modules['beeb_port_kit'] = types.ModuleType('beeb_port_kit')
sys.modules['beeb_port_kit'].__path__ = [KIT]
dfs = importlib.import_module('beeb_port_kit.dfs')

HOLE = 768
DISCS = {'main': ('CONE', 'PINE'), 'extra1': ('GLEN', 'EAGL'), 'extra2': ('DUNE', 'OWLE')}


def symbols(path):
    """Every symbol's value in the dump, by name."""
    out = {}
    for a in json.load(open(path))['assemblies']:
        for s in a['sections']:
            for kind in ('labels', 'assignments', 'defines'):
                for k, v in s.get(kind, {}).items():
                    out[k] = v['value']
    return out


def holes(orig, disc, course):
    """A course's 18 holes, from its two original files: NAME1 is holes 1-9 at its start, NAME2 holes 10-18, each
    hole the 768 bytes the game loads at &4100 (the files' code *SAVEs them as M.A to M.R)."""
    data = b''.join(open(os.path.join(orig, disc, f'{course}{n}'), 'rb').read()[:9 * HOLE] for n in (1, 2))
    return [data[i * HOLE:(i + 1) * HOLE] for i in range(18)]


def main():
    zx02, code_path, syms_path, orig, out = sys.argv[1:]
    code = bytearray(open(code_path, 'rb').read())
    s = symbols(syms_path)
    code_addr, screen, per_file = s['COURSE_CODE'], s['SCREEN_OUT'], s['HOLES_PER_FILE']
    stream_at = s['course_stream'] - code_addr  # where in the code its EQUW goes
    os.makedirs(out, exist_ok=True)
    print(f'{"file":9}{"holes":>7}{"packed":>8}{"delta":>8}{"spare":>7}{"load":>7}{"bytes":>7}{"sectors":>9}')
    sectors = 0
    for disc, courses in DISCS.items():
        for course in courses:
            h = holes(orig, disc, course)
            for f in range(18 // per_file):
                raw = b''.join(h[f * per_file:(f + 1) * per_file])
                packed = dfs.compress(raw, exe=zx02, name=f'{course}{f + 1}')
                delta = dfs.in_place_delta(packed, raw)
                start = code_addr - len(packed)
                spare = start - (screen + delta)  # bytes to spare on unpacking in place
                if spare < 0:
                    sys.exit(f'{course}{f + 1}: the stream needs {-spare} more bytes to unpack in place: give'
                             f' layout.6502\'s KIT_ROW more margin')
                code[stream_at:stream_at + 2] = start.to_bytes(2, 'little')
                data = packed + bytes(code)
                name = f'{course}{f + 1}'
                open(os.path.join(out, f'H_{name}'), 'wb').write(data)
                open(os.path.join(out, f'H_{name}.inf'), 'w').write(f'H.{name} {start:08X} {start:08X} L\n')
                n = (len(data) + 255) // 256
                sectors += n
                print(f'H.{name:7}{f * per_file + 1:>3}-{(f + 1) * per_file:<3}{len(packed):8}{delta:8}{spare:7}'
                      f'{start:7X}{len(data):7}{n:9}')
    print(f'{sectors} sectors')


if __name__ == '__main__':
    main()
