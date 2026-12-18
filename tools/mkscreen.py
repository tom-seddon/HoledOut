#!/usr/bin/env python3
"""The loading picture, SCREEN, packed for the improved front end: one ZX02 stream, loaded where it can unpack in
place over the picture (&3000, 19 rows of MODE 1), ending at the picture's end if it can, else as little past it as
it must. FFEE (src/ffee.6502, CALL FFEE_SCREEN) loads it at its own address, unpacks it, and clears any bytes past the
picture.

usage: mkscreen.py ZX02 SCREEN OUTDIR   (SCREEN: the original file; OUTDIR gets SCREEN and SCREEN.inf)"""
import importlib, os, sys, types

KIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'submodules', 'beeb-port-kit', 'py', 'beeb_port_kit')
sys.modules['beeb_port_kit'] = types.ModuleType('beeb_port_kit')
sys.modules['beeb_port_kit'].__path__ = [KIT]
dfs = importlib.import_module('beeb_port_kit.dfs')

START, ROWS = 0x3000, 19
END = START + ROWS * 640


def main():
    zx02, screen, out = sys.argv[1:]
    raw = open(screen, 'rb').read()
    if len(raw) != END - START:
        sys.exit(f'{screen}: {len(raw)} bytes, not the {END - START} of the picture')
    packed = dfs.compress(raw, exe=zx02, name='SCREEN')
    delta = dfs.in_place_delta(packed, raw)
    load = max(END - len(packed), START + delta)
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'SCREEN'), 'wb').write(packed)
    open(os.path.join(out, 'SCREEN.inf'), 'w').write(f'$.SCREEN {load:08X} {load:08X} L\n')
    print(f'SCREEN: {len(raw)} bytes packed to {len(packed)} ({(len(packed) + 255) // 256} sectors), at &{load:04X},'
          f' {max(0, load + len(packed) - END)} bytes past the picture')


if __name__ == '__main__':
    main()
