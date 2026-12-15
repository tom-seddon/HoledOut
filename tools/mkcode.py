#!/usr/bin/env python3
"""The improved game's main code, C.CD or C.CB, packed: one ZX02 stream, loaded so as to end where the game's screen starts
(&4400), from which it unpacks in place to &1100. FFEE's unpack_file (src/ffee.6502) loads it at its own address and
unpacks it; src/boot.6502 calls that.

usage: mkcode.py ZX02 CODE NAME OUTDIR   (CODE: the assembled file; NAME: C.CD or C.CB; OUTDIR gets C_CD and C_CD.inf)"""
import importlib, os, sys, types

KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'submodules', 'beeb-port-kit', 'py', 'beeb_port_kit')
sys.modules['beeb_port_kit'] = types.ModuleType('beeb_port_kit')
sys.modules['beeb_port_kit'].__path__ = [KIT]
dfs = importlib.import_module('beeb_port_kit.dfs')

START, END = 0x1100, 0x4400


def main():
    zx02, code, name, out = sys.argv[1:]
    raw = open(code, 'rb').read()
    if START + len(raw) > END:
        sys.exit(f'{name}: {len(raw)} bytes reach the screen')
    packed = dfs.compress(raw, exe=zx02, name=name)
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
