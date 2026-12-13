# Holed Out

Improving Holed Out (BBC Micro, 1989, Gordon J Key / The Fourth Dimension): all six courses on one disc by
compression, and a faster hole redraw, keeping the 32K Model B working. Findings so far: `docs/analysis.md`.

## Layout

- `orig/`: the original disc images, never modified. `orig/hfe` are the originals; `orig/bbcmicro.co.uk` are
  repacked copies, for reference only.
- `src/`: Baron source, the master copy of the game's code. `holedout.6502` is C.CD (Model B) and DRIVER with
  `MASTER=0`, C.CB (Master) with `MASTER=1`; `driver2.6502` and `ffee.6502` are the small files. Labels are named
  after their C.CD address (`Lxxxx`; `Mxxxx` for places only C.CB has) until they're given real names, and the
  comments give each line's original C.CD/C.CB address and bytes.
- `tools/`: Python and Node tools (see the top of each file). `mksrc.py` and `mkmerged.py` generated the first
  source (in BeebASM syntax, since converted); edit `src/` by hand from now on rather than regenerating it.
- `docs/`: notes.
- `submodules/`: `baron` (Rich Talbot-Watkins's assembler, pinned at a release), `zx02` (Tom's fork) and `beeb`
  (Tom's BBC tools, for `ssd_create.py`). `git submodule update --init --recursive` (Baron has one of its own).
- `build/`: everything generated, and nothing else goes anywhere else. `build/work/` is a scratch area for one-off
  scripts and output; anything worth keeping moves into `tools/`.

## Build

- `make` (= `make orig dis check`): decode the HFEs to `build/orig/NAME.ssd` and extract them to `build/orig/NAME/`
  (`main`, `extra1`, `extra2`), trace-disassemble C.CD and C.CB to `build/dis/cd.lst` and `cb.lst`, assemble `src/`
  into `build/asm/b` and `build/asm/master`, and compare every file with the original, byte for byte.
- `make disc`: `build/disc/holedout.ssd`, the original main disc's files with the assembled ones in their place.
- `make shift_test`: the relocation test. Assembles `src/holedout.6502` with `SHIFT_PAD` (default 37) bytes
  inserted before `L1143`, so nearly everything moves, then plays hole 1 on a Model B and a Master and compares the
  view with the original disc's. Run it after changing the source in ways the byte-for-byte check can't cover. It only
  exercises start-up and drawing hole 1.
- `make baron`: build Baron from `submodules/baron` with CMake (and Ninja if there is one) into `build/baron`; every
  target that assembles does this first. `BARON=path` uses another.
- `make zx02`: build zx02 with its own Makefile into `build/zx02`. That needs GNU make 3.82 or later; macOS's make
  is 3.81, so the Makefile runs `gmake` for it there (`RECENT_GNU_MAKE`).
- `make compress_stats`: ZX02 sizes of the courses and code.
- `make profile`: hole 1's drawing on a Model B in jsbeeb, profiled by routine (`build/profile`).
- `make draw_stats`: counts for the same drawing (triangles, rows, pixels, OSWRCH calls).
- `make clean`.

## Baron

Sources are `.6502`, one `SECTION` per file the build writes (`filename`), with a `guard` where something lives
above it: an overrun is an error. `TRUE` is 1 and `NOT` is bitwise, so test a 0/1 flag as `MASTER = 0`, never
`NOT(MASTER)`. A `SECTION` can't be inside an `IF`. `--warn 3` lists branches that cross a page. Its docs are in
`submodules/baron/docs` (`guide.md`, `reference.md`).

## Emulator

jsbeeb and jsbeeb-mcp are local npm dependencies (`package.json`, exact versions; `npm ci`), and `.mcp.json` runs
the local jsbeeb-mcp. Use the latest versions: when refreshing, check `npm view jsbeeb version` and pin exactly.
`tools/beeb.mjs` holds the helpers for headless runs (`startHole1` plays the front end to hole 1 on either machine).
Its `open()` traps BRKs: any run that meets one throws `BRK at &xxxx` (`make brk_check` proves it still fires).

## Git

- `README.md` is Tom's: don't write or edit it; suggest changes instead.
- Work on a branch per piece of work (reassembly, loader/compression, renderer), committing each change separately
  once it's built and checked, without asking. Merging into `main` needs Tom's agreement every time. Don't push
  unless asked.
