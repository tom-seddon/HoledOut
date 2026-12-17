#!/usr/bin/env python3
"""The improved game's code, packed (ZX02): each file is one stream, loaded where its .inf says.

The game, C.CD or C.CB, is everything the start needs (src/layout.6502, START_PANEL on): the game from &1100, its course
menu, the status panel, the start-up, the panel's characters, spt and DRIVER. C.CB has spt's last 224 bytes (two sprites)
in its code instead, at spt_b, out of Econet's &0B00-&0CFF, and the start-up copies the rest. It unpacks in place to &1100, over the
screen too, as the display is off. The renderer for sideways RAM, C.SW2, is loaded where the title picture goes afterwards
(BANK_LOAD) and unpacks into its bank. FFEE's unpack_file and load_bank (src/ffee.6502) load each at its own address and
unpack it; src/boot.6502 calls those.

usage: mkcode.py ZX02 NAME ASMDIR PARTSDIR SPT OUTDIR
  NAME      C.CD, C.CB or C.SW2
  ASMDIR    the build it's from: NAME, its menu (H.MENUB or H.MENUS), START, DRIVER and symbols.json
  PARTSDIR  has PANEL and CHARS (tools/mkpanel.py)
  SPT       the original disc's spt
  OUTDIR    gets C_CD and C_CD.inf, or the same for the others"""
import os, sys
from mkcourses import dfs, symbols


def main():
    zx02, name, asm, parts, spt, out = sys.argv[1:]
    s = symbols(os.path.join(asm, 'symbols.json'))
    read = lambda *path: open(os.path.join(*path), 'rb').read()
    raw = read(asm, name)
    if name == 'C.CB':
        sprites = read(spt)[0x200:]
        at = s['spt_b'] - 0x1100
        if len(sprites) != 0xE0 or raw[at:at + len(sprites)] != bytes(len(sprites)):
            sys.exit(f'{name}: spt_b is not the 224 bytes spt has from &0B00')
        raw = raw[:at] + sprites + raw[at + len(sprites):]
        spt_size = 0x200  # the rest isn't copied
    else:
        spt_size = None
    if name.startswith('C.SW'):
        packed = dfs.compress(raw, exe=zx02, name=name)
        load = s['BANK_LOAD']
        spare = 19 * 640 - len(packed)
        if spare < 0:
            sys.exit(f'{name}: the stream is {-spare} bytes longer than the picture that must cover it')
    else:
        start = 0x1100
        image = bytearray()
        for what, at, data, limit in (
                (name, start, raw, s['MENU_CODE']),
                ('the menu', s['MENU_CODE'], read(asm, 'H.MENUB' if name == 'C.CD' else 'H.MENUS'), s['START_PANEL']),
                ('PANEL', s['START_PANEL'], read(parts, 'PANEL'), s['START_CODE']),
                ('START', s['START_CODE'], read(asm, 'START'), s['START_CHARS']),
                ('CHARS', s['START_CHARS'], read(parts, 'CHARS'), s['START_SPT']),
                ('spt', s['START_SPT'], read(spt)[:spt_size], s['START_DRIVER']),
                ('DRIVER', s['START_DRIVER'], read(asm, 'DRIVER'), s['START_DRIVER'] + s['DRIVER_SIZE'])):
            if at + len(data) > limit:
                sys.exit(f'{name}: {what}, {len(data)} bytes at &{at:04X}, goes past &{limit:04X}')
            image += bytes(at - start - len(image)) + data
        raw = bytes(image)
        packed = dfs.compress(raw, exe=zx02, name=name)
        end = start + dfs.in_place_delta(packed, raw) + len(packed)  # the least it can end at, to unpack in place
        load = end - len(packed)
        if end > 0x8000:
            sys.exit(f'{name}: the stream ends at &{end:04X}')
        spare = 0x8000 - end
    os.makedirs(out, exist_ok=True)
    file = os.path.join(out, name.replace('.', '_'))
    open(file, 'wb').write(packed)
    open(file + '.inf', 'w').write(f'{name} {load:08X} {load:08X} L\n')
    print(f'{name}: {len(raw)} bytes packed to {len(packed)} ({(len(packed) + 255) // 256} sectors), at &{load:04X},'
          f' {spare} bytes to spare')


if __name__ == '__main__':
    main()
