#!/usr/bin/env python3
"""The improved game's code, each file packed as one ZX02 stream. The main code, C.CD or C.CB, is loaded so as to end where
the game's screen starts (&4400), from which it unpacks in place to &1100. The renderer for sideways RAM, C.SWR or C.SW2,
is loaded where the title picture goes afterwards (&3000, src/layout.6502's BANK_LOAD) and unpacks into its bank. FFEE's
unpack_file and load_bank (src/ffee.6502) load each at its own address and unpack it; src/boot.6502 calls those.

usage: mkcode.py ZX02 CODE NAME OUTDIR   (CODE: the assembled file; NAME: C.CD, C.CB, C.SWR or C.SW2; OUTDIR gets C_CD and
C_CD.inf, or the same for the others)"""
import importlib, os, sys, types

KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'submodules', 'beeb-port-kit', 'py', 'beeb_port_kit')
sys.modules['beeb_port_kit'] = types.ModuleType('beeb_port_kit')
sys.modules['beeb_port_kit'].__path__ = [KIT]
dfs = importlib.import_module('beeb_port_kit.dfs')

START, END = 0x1100, 0x4400
BANK_LOAD, PICTURE = 0x3000, 19 * 640


def main():
    zx02, code, name, out = sys.argv[1:]
    raw = open(code, 'rb').read()
    packed = dfs.compress(raw, exe=zx02, name=name)
    if name.startswith('C.SW'):
        load = BANK_LOAD
        spare = PICTURE - len(packed)
        if spare < 0:
            sys.exit(f'{name}: the stream is {-spare} bytes longer than the picture that must cover it')
    else:
        if START + len(raw) > END:
            sys.exit(f'{name}: {len(raw)} bytes reach the screen')
        load = END - len(packed)
        spare = load - (START + dfs.in_place_delta(packed, raw))
        if spare < 0:
            sys.exit(f'{name}: the stream needs {-spare} more bytes to unpack in place')
    os.makedirs(out, exist_ok=True)
    file = os.path.join(out, name.replace('.', '_'))
    open(file, 'wb').write(packed)
    open(file + '.inf', 'w').write(f'{name} {load:08X} {load:08X} L\n')
    print(f'{name}: {len(raw)} bytes packed to {len(packed)} ({(len(packed) + 255) // 256} sectors), at &{load:04X},'
          f' {spare} bytes to spare')


if __name__ == '__main__':
    main()
