# Holed Out

Improving Holed Out (BBC Micro, 1989, Gordon J Key / The Fourth Dimension): all six courses on one disc by
compression, and a faster hole redraw, keeping the 32K Model B working. Findings so far: `docs/analysis.md`.

## Layout

- `orig/`: the original disc images, never modified. `orig/hfe` are the originals; `orig/bbcmicro.co.uk` are
  repacked copies, for reference only.
- `tools/`: Python and Node tools (see the top of each file).
- `docs/`: notes.
- `submodules/zx02`: Tom's zx02 fork (`git submodule update --init`).
- `build/`: everything generated, and nothing else goes anywhere else. `build/work/` is a scratch area for one-off
  scripts and output; anything worth keeping moves into `tools/`.

## Build

- `make` (= `make orig dis`): decode the HFEs to `build/orig/NAME.ssd` and extract them to `build/orig/NAME/`
  (`main`, `extra1`, `extra2`), then trace-disassemble C.CD and C.CB to `build/dis/cd.lst` and `cb.lst`.
- `make zx02`: build zx02 with its own Makefile into `build/zx02`. That needs GNU make 3.82 or later; macOS's make
  is 3.81, so the Makefile runs `gmake` for it there (`RECENT_GNU_MAKE`).
- `make compress_stats`: ZX02 sizes of the courses and code.
- `make profile`: hole 1's drawing on a Model B in jsbeeb, profiled by routine (`build/profile`).
- `make draw_stats`: counts for the same drawing (triangles, rows, pixels, OSWRCH calls).
- `make clean`.

## Emulator

jsbeeb and jsbeeb-mcp are local npm dependencies (`package.json`, exact versions; `npm ci`), and `.mcp.json` runs
the local jsbeeb-mcp. Use the latest versions: when refreshing, check `npm view jsbeeb version` and pin exactly.
`tools/beeb.mjs` holds the helpers for headless runs (`startHole1` plays the front end to hole 1).

## Git

- `README.md` is Tom's: don't write or edit it; suggest changes instead.
- Work on a branch per piece of work (reassembly, loader/compression, renderer), committing each change separately
  once it's built and checked, without asking. Merging into `main` needs Tom's agreement every time. Don't push
  unless asked.
