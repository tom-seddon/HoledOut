# Holed Out: initial analysis (2026-12-13)

About the original game, but for "Loading", whose improved times are the loader work's (2026-12-14), from before the code was
packed and the front end loaded the sideways RAM bank's file. Where the improved game stands is in `docs/plan.md`.

## Discs

- `orig/hfe/*.hfe`: HxC v3, FM, 40 track single sided. All sectors decode cleanly, no protection beyond junk catalogue
  entries. `tools/hfe2ssd.py` converts them. Treated as the originals.
- `orig/bbcmicro.co.uk/*.ssd`: repacked (HOLED, HOLED2, xxxRAM files); not used.
- Code is identical on all three original discs apart from the two course names embedded in `!BOOT`, `C.CB` and
  `C.CD`.

## Files (original disc)

| file | load | notes |
|---|---|---|
| `!BOOT` | &1A00 | BASIC front end (PAGE=&1100). Master path if OSBYTE &81 says Master and banks 4,5 are RAM. |
| `SCREEN` | &3000 | title picture |
| `FFEE` | &900 | text printer used by the BASIC |
| `C.CD` | &1100 | Model B game, &1100-&40D8 |
| `C.CB` | &1100 | Master game: the same program, slightly reassembled |
| `spt` | &900 | |
| `DRIVER` | &426 | UI routines + BREAK handler, entry &7C8 then JMP &1143 |
| `DRIVER2` | &450 | B: `L. C.CD 1100`, `L. SPT 900`, `RUN DRIVER` |
| `xxxx1`/`xxxx2` | &2000 | a course: 9 holes x &300 each at &2000-&3AFF, plus a stub at &3B00 |
| `M.A`-`M.R` | &4100 | the current course's 18 holes, written by the stubs |

Model B course start: `RUN CONE1` -> stub `*SAVE`s M.A-M.I -> `RUN CONE2` -> M.J-M.R -> `RUN DRIVER2`. The game
then loads `M.x` to &4100 per hole. The M files on each disc are just whichever course was played last
(verified byte for byte). About 30 s of the start-up is these saves, and the disc must be writable.

Master: `*SRLOAD`s both courses into banks 4 and 5 (&8000/&9B00), no saves.

## Memory (game running)

- Screen: MODE 1, CRTC R6=24, start &4400: 24 character rows, &4400-&7FFF; view on the left, panel on the right.
- &3000-&43FF: tables, code tail, hole data at &4100.
- &0E00/&0F00: per-scanline span min/max x.

## Renderer

VDUV is hooked to &1A9F (set at &1C15). Custom PLOT codes:

- &F5: clear both span tables (&1A8F, 256 entries each), walk the triangle's 3 edges into them (&1C50, Bresenham one
  pixel per step, calling &1C20 per pixel), then fill rows &20-&FF (&1B68), one pixel at a time with read-modify-write
  and a 2x4 dither (`ORA &1C15,X`, a table patched at &1A81).
- &FD: edges only. &F6/&F7: &34ED.

## Profile: hole 1 of Cone Links, Model B (jsbeeb 3.2.0)

`make profile` (`tools/hole_profile.mjs`), from the first custom PLOT to the last change on screen: **20.46 s**.

| | s | % |
|---|---|---|
| span fill &1B68-&1C14 | 8.06 | 39.4 |
| MOS (VDU queue/PLOT, lines, chars) | 5.08 | 24.8 |
| edge walk &1C20-&1D5D | 3.42 | 16.7 |
| span table clear &1A8F | 2.15 | 10.5 |
| other game code (3D maths etc.) | 0.95 | 4.6 |
| IRQ | 0.64 | 3.1 |
| VDUV entry | 0.16 | 0.8 |

`make draw_stats`: 882 filled triangles (mostly trees), median 6 rows tall, 119,422 pixels in total. About 20,400 OSWRCH calls.
Within MOS time:
- &1990 draws two vertical lines down the sides of the view (x = 1 and 1023) from 192 above the graphics origin to
  16,320 below it, and the Model B's MOS walks every step, off screen or not: 1.31 s, almost all of it in the last
  byte of each DRAW (~650,000 cycles each). The Master's MOS doesn't: ending the lines just below the screen saved
  2.35 s a hole on the B (the mean over all 108 holes, from loading the hole to the finished view; it is called
  more than once) and 0.03 s on the Master.
- The panel's text printer (`L0646`, in DRIVER) clears each character's cell first (`L06E6`): it redefines char 159
  as a solid block and prints it with VDU 5 in the background colour, then prints the character. The MOS plots a
  VDU 5 character a pixel at a time, so the 64-pixel block costs ~26,000 cycles against ~8,500 for a letter (the
  redefinition is ~2,000). Hole 1's drawing prints 82 panel characters: 1.07 s on blocks. The panel's columns are
  6 pixels apart (10 to a row, 4 pixels a byte), so the cells aren't byte aligned, which is presumably why it uses
  VDU 5; a block is 8 pixels wide, and the next cell's block covers the overlap.

## Compression (ZX02, `make compress_stats`)

| | raw | ZX02 |
|---|---|---|
| 6 courses, holes packed separately | 82,944 | 66,662 |
| 6 courses, each hole primed with the previous one | 82,944 | 55,306 |
| 6 courses, each packed whole | 82,944 | 51,142 |
| code (C.CD, C.CB, SCREEN, !BOOT, small files) | 45,300 | 22,516 |

A 40 track single sided disc holds 398 x 256 = 101,888 bytes.

Per file of the improved disc (`tools/mkcourses.py`, `tools/mkscreen.py`): a course in halves is 3,433-5,009 bytes
packed per half (Cone Links and Pine Isles pack best, ~3.5K; the extra courses ~4.7-5K); in thirds 2,281-3,411. All
six courses: 228 sectors in halves, 245 in thirds. Each file also carries the unpacking code (~330 bytes). SCREEN
packs from 12,160 to 2,516 bytes.

## Loading (jsbeeb, `tools/loadtime.mjs`, `make load_times`)

jsbeeb times the disc realistically, the motor's spin-up included (about 1 s when it has stopped), and a load can vary
by up to ~0.8 s with where the disc is in its turn; these are single runs.

The original (main disc):
- Model B: boot to the first question 5.7-7.2 s (`*RUN !BOOT`, which then CHAINs itself again from &1100, 0.75-1.15
  s; SCREEN, 12K, 1.5-2.3 s; FFEE loaded twice). From the last answer to hole 1's first triangle 33-35 s: the loading
  screen ~2.6 s, `RUN CONE1` ~2.5 s, its 18 `*SAVE`s and CONE2 ~17.6 s, DRIVER2, C.CD, spt and DRIVER ~4.9 s, `M.A`
  0.26 s (the motor still running), a fixed 3 s wait, ~4.45 s of hole setup. Each later hole, the motor stopped
  (5 s idle): `L2F0B` takes 4.13-4.31 s (~1.1 s to load `M.x`, then the 3 s wait), ~8.6 s to the first triangle.
- Master: four `*SRLOAD`s of 6.3 s each before the first question (32.7-33.4 s); after the last answer ~6 s to the
  game (C.CB 3.7 s), from the menu key to hole 1's first triangle ~3.1 s; each later hole 0.01 s from sideways RAM.

The improved game (`build/disc/holedout.ssd`, halves):
- First question: 3.8 s on a B, 3.9 s on a Master (SCREEN packed and unpacked by FFEE, no second CHAIN, FFEE once,
  no `*SRLOAD`s). The screen there is byte for byte the original's.
- Last answer to the course menu ~8.7 s on a B (the loading screen ~2.4 s, C.CD 3.0 s, spt 0.7 s, DRIVER, the menu
  file 0.5 s); menu key to hole 1's first triangle 3.9 s on a 32K B, ~4.9-5.3 s on a Master for a course not in
  sideways RAM yet (both halves loaded, ~2.8 s), ~3.1 s for the one already there.
- Each later hole on a 32K B, the motor stopped: `L2F0B` 2.27-2.52 s (OSFILE of a half, 15-21 sectors, and the
  unpack, up to ~0.2 s, less for a half's early holes: it stops after the hole wanted), 5.0-5.5 s to the first
  triangle. In thirds: 2.10-2.32 s, 4.7-5.4 s: about 0.2 s a hole less, for 17 more sectors and 6 more files.

## Reassembly (`src/`)

C.CB and C.CD are the same program; C.CD is longer in places, so most of C.CB sits 25-49 bytes lower. One source
builds both (`MASTER`), aligned instruction by instruction by `tools/mkmerged.py`. They really differ in:

- choosing the hole's data: on the Model B a letter in the `"M.A"` file name (`L2F09`) and an OSFILE load
  (block at `L4050`, to &4100); on the Master a sideways RAM address (C.CB &2EE8-&2EEA) and a copy from the bank;
- start-up: C.CD clears more tables (&1353-&139A, &3B7F-&3B90, &1537-&153A);
- the B's course reload (`"/ PINE1"`, `"/ CONE1"` OSCLI strings at `L2F9D`, `L2FA5`).

Addresses not found by tracing, made symbolic: word tables at `L3BEB`, `L3BF9` (sprites) and `L3C8B` (messages);
LDX #/LDY # pairs for OS calls and messages; LDA #/STA pairs setting VDUV (`L1C15`) and a pointer at `L3606`;
code at C.CD &1C08 that only runs when `L1A65` patches the RTS before
it (`L1C07`) to a NOP. The first shift test failed on the VDUV pair: everything drew except the
ground and trees.

&1353-&139A holds stale bytes from an earlier assembly in both versions (C.CD clears it at start-up).

Hole 1 takes 18.97 s to draw on a Master (20.47 s on a Model B): the same renderer.

## Free space

Almost none on the Model B. C.CD runs &1100-&40D8 against the hole data at &4100 (40 bytes free; 3 once the side
lines were fixed); DRIVER runs &426-&7FE (2 bytes free below &800). spt holds sprites at &900-&BDF, the BASIC leaves
the players' details at &BE0, char 159's definition is in page &C, the span tables are &E00-&FFF, the screen is
&4400-&7FFF. A faster renderer has to make room for itself: the old renderer's code goes when its replacement
arrives, and the stale table at &1353 (cleared at start-up, then workspace) and similar could move.

Outside the files, unused in play: &03A1-&03DF (the cassette filing system's workspace; the game uses &0380-&03A0),
&0880-&08BF (the printer buffer; the game prints nothing), and the stack page below &01AF (the lowest the stack went
over every view of `make views` was &01AF on a B, &01BB on a Master). Not free: &0800-&087F (sound), &08C0-&08FF
(the BASIC defines all four envelopes), &0BE0-&0BFF (the players' details; spt fills &900-&BDF exactly). The
13 bytes at DRIVER's &0732 are never run: nothing on any disc calls them.

## Discs

The three discs' C.CD and C.CB differ only in the two course names (in the OSCLI strings `"/ xxxx1"`, the
Master's course menu and the panel names), so the source builds all three (`DISC`).

