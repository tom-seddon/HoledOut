#!/usr/bin/env python3
"""The status panel as the original's front end leaves it, so that the improved game can load it drawn: BASIC took 2.2 s.

This draws what lines 280-320 of the original !BOOT do (src/boot.6502's first listing, from which the character
definitions are read; FFEE's printer puts the text in), without a course's name, which the game prints. It was the
original's byte for byte, drawn in jsbeeb, when this was written; make views compares it, as each view is the whole screen.

usage: mkpanel.py BOOT_SOURCE FFEE OUTDIR
  BOOT_SOURCE  src/boot.6502
  FFEE         the original disc's FFEE (its digits' and other characters' definitions)
  OUTDIR       gets PANEL, the panel's 128 bytes of each of the 24 character rows in turn (3,072 bytes), and CHARS,
               the definitions of characters 128 to 158 (248 bytes)"""
import os, re, sys

LEFT, WIDTH, LINES = 256, 64, 192        # the panel's first pixel, its pixels and the screen's lines


def definitions(source, proc):
    """The VDU 23s of one of the listing's procedures: character -> its 8 bytes."""
    listing = source[:source.index('ENDBASIC')]
    text = listing[listing.index('DEFPROC' + proc):]
    text = re.sub(r'\n\s*\d+VDU', ',', text[:text.index(':ENDPROC')])
    numbers = [int(n) for n in re.findall(r'\d+', text[text.index('VDU') + 3:])]
    out = {}
    while numbers:
        assert numbers[0] == 23, f'{proc}: {numbers[:10]}'
        out[numbers[1]] = numbers[2:10]
        del numbers[:10]
    return out


class Screen:
    """MODE 1 in pixels, as the game shows it: y up from its last line, 4 units a pixel."""
    def __init__(self):
        self.pixels = [[0] * 320 for _ in range(LINES)]
        self.window = (0, 0, 319, LINES - 1)

    def plot(self, x, y, colour, xor=False):
        x0, y0, x1, y1 = self.window
        if x0 <= x <= x1 and y0 <= y <= y1:
            self.pixels[y][x] = self.pixels[y][x] ^ colour if xor else colour

    def units(self, x0, y0, x1, y1):
        self.window = (x0 // 4, y0 // 4, min(x1 // 4, 319), min(y1 // 4, LINES - 1))

    def line(self, x0, y0, x1, y1, colour):      # across or up only
        xs, ys = sorted((x0 // 4, x1 // 4)), sorted((y0 // 4, y1 // 4))
        for y in range(ys[0], ys[1] + 1):
            for x in range(xs[0], xs[1] + 1):
                self.plot(x, y, colour)

    def clear(self, colour, xor=False):
        x0, y0, x1, y1 = self.window
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.plot(x, y, colour, xor)

    def char(self, x, y, glyph, colour):
        for row, bits in enumerate(glyph):
            for bit in range(8):
                if bits & 0x80 >> bit:
                    self.plot(x // 4 + bit, y // 4 - row, colour)


def main():
    boot, ffee, out = sys.argv[1:]
    source = open(boot).read()
    logo, chars = definitions(source, 'ch1'), definitions(source, 'chars')
    assert sorted(logo) == list(range(128, 136)) and sorted(chars) == list(range(128, 159))
    others = open(ffee, 'rb').read()[0x9f7 - 0x900:]         # L09F7: 6 7 8 9 : ; (a ball and a per cent sign the last)
    s = Screen()
    # line 280: two borders; 290: a line under each item
    for o in (0, 4):
        for a in ((1023 + o, o, 1023 + o, 765 - o), (1023 + o, 765 - o, 1279 - o, 765 - o),
                  (1279 - o, 765 - o, 1279 - o, o), (1279 - o, o, 1023 + o, o)):
            s.line(*a, 1)
    for t in range(18):
        if 0x2b63f & 1 << t:
            s.line(1031, 721 - 40 * t, 1268, 721 - 40 * t, 1)
    # 300: the power meter's marks
    step, x, o = 118, 1023, 66
    for _ in range(4):
        x += step
        s.line(x, 36, x, 32, 3)
        s.line(x, 8, x, 12, 3)
        step, o = int(step - o), o * .22
    # 310: HOLED OUT, in green on red, then all but its edge the other way up (XOR 3)
    s.units(1027, 721, 1279, 765)
    s.clear(1)
    for n in range(8):
        s.char(1039 + 32 * n, 757, logo[128 + n], 2)
    s.units(1031, 725, 1271, 761)
    s.clear(3, xor=True)
    # 310-320: the text, by FFEE's printer: 6 pixels a character, 10 to a line of 10 pixels
    s.units(1031, 3, 1271, 1015)
    for col, row, text, colour in ((0, 3, ' ', 3), (0, 4, 'HOLE', 3), (0, 5, 'PAR', 3), (0, 6, 'LENGTH', 3), (0, 15, 'RANGE', 3),
                                   (0, 18, 'CLUB POWERMETER', 3), (8, 19, 'O;', 2)):
        for c in text:
            x, y = 1035 + 24 * col, 835 - 40 * row
            s.char(x, y, [255] * 8, 0)
            if 'A' <= c <= 'Z':
                s.char(x, y, chars[ord(c) - ord('A') + 128], colour)
            elif '6' <= c <= '@':
                n = (ord(c) + 2 & 7) * 8
                s.char(x, y, others[n:n + 8], colour)
            else:
                assert c == ' '
            col += 1
            if col == 10:
                col, row = 0, row + 1
    panel = bytearray()
    for row in range(LINES // 8):
        for x in range(LEFT, LEFT + WIDTH, 4):
            for n in range(8):
                byte = 0
                for i, p in enumerate(s.pixels[LINES - 1 - row * 8 - n][x:x + 4]):
                    byte |= (p >> 1 << 7 | (p & 1) << 3) >> i
                panel.append(byte)
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'PANEL'), 'wb').write(panel)
    open(os.path.join(out, 'CHARS'), 'wb').write(bytes(b for c in range(128, 159) for b in chars[c]))


if __name__ == '__main__':
    main()
