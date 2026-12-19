# Holed Out

Improving Holed Out (BBC Micro, 1989, Gordon J Key / The Fourth Dimension): all six courses on one disc by
compression, and a faster hole redraw, keeping the 32K Model B working.

**Start here:** `docs/plan.md` (where the work stands, the next steps, setting up on another computer), then
`docs/analysis.md` (findings and measurements). Keep `docs/plan.md` current as work lands. The course and hole data
is described in `docs/course_format.md`, and how far each club goes in `docs/clubs.md`.

## Layout

- `orig/`: the original disc images, never modified. `orig/hfe` are the originals; `orig/bbcmicro.co.uk` are
  repacked copies, for reference only.
- `src/`: Baron source, the master copy of the game's code. `holedout.6502` is C.CD (Model B) and DRIVER with
  `MASTER=0`, C.CB (Master; in the improved game, any machine with sideways RAM) with `MASTER=1`, and each build's
  course menu (improved game); `render.6502` is the renderer, included in the main code for C.CD and the original
  builds, and for the improved C.CB assembled for a sideways RAM bank (the file C.SW2, which the front end puts there) with
  `bank2.6502`'s fill, multiply and tables, `edge2.6502`'s edges, `point2.6502`'s points, `tree2.6502`'s trees and
  `misc2.6502`'s odds and ends; `driver2.6502` and `ffee.6502` are the small files, `boot.6502` the front end (!BOOT; `VERSION`,
  the number it shows at the start, is there),
  `course.6502` the code in each course file, `nine.6502` the holes of each course's 9-hole round (Tom's to choose), `layout.6502` where the course files go, `zx02.6502` the depacker,
  `os.6502` and `courses.6502` shared names. Labels are named
  after their C.CD address (`Lxxxx`; `Mxxxx` for places only C.CB has) until they're given real names, and the
  comments give each line's original C.CD/C.CB address and bytes.
- `tools/`: Python and Node tools (see the top of each file). `mksrc.py` and `mkmerged.py` generated the first
  source (in BeebASM syntax, since converted); edit `src/` by hand from now on rather than regenerating it.
- `docs/`: notes.
- `recordings/`: the original game's views and rounds as the checks recorded them, committed: see "Recordings" below.
- `submodules/`: `baron` (Rich Talbot-Watkins's assembler, pinned two commits after v0.6.0), `zx02` (Tom's fork) and `beeb`
  (Tom's BBC tools, for `ssd_create.py`). `git submodule update --init --recursive` (Baron has one of its own).
- `build/`: everything generated but `recordings/`, and nothing generated goes anywhere else. `build/work/` is a scratch area for one-off
  scripts and output; anything worth keeping moves into `tools/`.

## Build

- `make` (= `make orig dis check asm`): decode the HFEs to `build/orig/NAME.ssd` and extract them to
  `build/orig/NAME/` (`main`, `extra1`, `extra2`), trace-disassemble C.CD and C.CB to `build/dis/cd.lst` and
  `cb.lst`, assemble the original game (`ORIGINAL=1`) for each disc into `build/check/NAME/b` and `.../master` and
  compare every file with that disc's, byte for byte, then assemble the improved game (`ORIGINAL=0`) into
  `build/asm/main/b` and `.../master` (the same for any `DISC`), and the course files (`tools/mkcourses.py`) into
  `build/asm/courses`: `COURSE_SPLIT` files a course (default 2, halves), each its holes packed with ZX02 and the code
  that unpacks them.
- Source flags: `MASTER` (C.CB, else C.CD), `DISC` (0, 1, 2: whose two course names, the only difference between the
  three discs' code), `ORIGINAL` (1: the game as it was, byte for byte; 0: improved). Every change to the game goes
  under `ORIGINAL = 0`, so `make check` keeps proving the original.
- `make disc`: `build/disc/holedout.ssd`, the improved game with all six courses, `DISC_TRACKS` (default 40) tracks.
  C.CD, C.CB and C.SW2 are packed on it (`tools/mkcode.py`); FFEE (`unpack_file`, `load_bank`) unpacks them for
  the front end. C.CD and C.CB there are all the game starts with, in one file (`layout.6502`, START_PANEL on): the code, the course menu, the
  start-up, spt, DRIVER and the status panel (`tools/mkpanel.py` draws it).
- C.CB is one build for any machine with sideways RAM. With one bank (**1-bank**) the bank has the renderer and each hole
  comes off the disc; with two (**2-bank**) the second has the course. `MAX_BANKS=1` (any target): use one bank even where there
  are more (a Master).
- `make shift_test`: the relocation test. Assembles `src/holedout.6502` with `SHIFT_PAD` (default 37) bytes
  inserted before `L1143`, so nearly everything moves (the original game, `ORIGINAL=1`), then plays hole 1 on a Model B
  and a Master and compares the view with the original disc's, then plays each of `SHIFT_ROUNDS` (default `stroke`;
  `match` too, from `recordings/rounds/list`'s main disc) whole on both, the recorded shots replayed, every screen
  compared with `recordings/`. Run it after changing the source in ways the byte-for-byte check can't cover. It stops if the
  recordings are out of date (below): `make views` and `make rounds` first, which make them again. About 5
  minutes (the original's drawing speed), 10 with `SHIFT_ROUNDS='stroke match'`.
- `make baron`: build Baron from `submodules/baron` with CMake (and Ninja if there is one) into `build/baron`; every
  target that assembles does this first. `BARON=path` uses another.
- `make zx02`: build zx02 with its own Makefile into `build/zx02`. That needs GNU make 3.82 or later; macOS's make
  is 3.81, so the Makefile runs `gmake` for it there (`RECENT_GNU_MAKE`).
- `make compress_stats`: ZX02 sizes of the courses and code.
- `make maps`: a map of every hole of all six courses, SVG and PNG, in `build/maps` (`tools/holemap.py`, with
  `index.html` showing them all and a JSON of each course as read); the format is in `docs/course_format.md`.
- `make views`: the improved game against the original discs, byte for byte: every hole of all six courses on
  each of `tools/beeb.mjs`'s `MACHINES` (`b`: a Model B, 32K, no sideways RAM, so C.CD; `swr1` and `swr2`: the same with
  one and two banks of sideways RAM, compared with the original on a B; and `master`), the view from the tee and after each of `VIEW_SHOTS` (default 4) shots, played the same in
  both (`tools/views.mjs`), with mean drawing times: 2,160 views. `VIEW_MODELS`, `VIEW_COURSES` pick a subset, `SPAN_CHECK=1`
  adds the span tables' check. It runs one emulator per CPU, so the more cores the better:
  about 7 minutes on 16 cores, if the recordings are up to date (below).
- `make views_short`: 12 holes of those, two shots each, on each machine (144 views, about half a minute on 16 cores): the
  quick check of a change (`tools/views_short.sh`). It won't run if the recordings are out of date.
- `make triangle_check`: `TRIANGLES` (default 2000) random triangles, on and off the screen, by the original's renderer
  and the improved one, the span tables and the screen the same after each. Run it after changing `src/render.6502`.
- `make bank_check`: the sideways RAM banks the front end chooses (`FNsw`) on nine machines, among them a B with no ROM
  board, whose sockets each show up in four banks, and hole 1's view the same on all. Run it after changing the probe
  or the start-up's use of the banks.
- `make menu_check` (`tools/menu_check.mjs`): the course menu between rounds on each machine: the files it loads (none on a 2-bank machine, which keeps
  the menu in the course's bank), and that it and the courses chosen from it are right. Run it after changing the menu or how it loads. Under a minute.
- `make rounds`: whole rounds, the improved game against the original discs (`tools/round_check.sh`,
  `tools/round.mjs`): each of `ROUNDS` (default: one player on Cone Links, match play on Pine Isles, four players on
  Glen Aigre) on each of `ROUND_MODELS` (as for `make views`) played to the 18th hole's scores (`ROUND_HOLES` ends
  them sooner), every view and the scores compared, and the next round's first view, the same course chosen again from
  the menu that follows. `ROUND_MODELS` also has `swr1-net`, `swr2-net` and `master-net`: those machines load the
  improved game from jsbeeb's emulated Econet file server (`tools/net.mjs` puts the disc's files there), for the rounds in
  `ROUND_NET` (default the stroke round). The original's rounds choose shots by trial and are kept in
  `recordings/`; the improved game's replay the original's shots. 3,352 screens (312 from the server), about 10 minutes on 16 cores. Shorter
  rounds (`ROUND_HOLES=N`) and any not in `recordings/rounds/list` keep their originals in `build/rounds`.
  `ROUNDS='$(ROUNDS_ALL)'` has all three kinds on every course. Times are in `docs/plan.md`.
- `make nine_check` (`tools/nine_check.sh`): rounds of 9 holes, which the original hasn't got: the recorded rounds' courses and players on
  `src/nine.6502`'s holes, on each machine. One player's views are compared with the original's of the same holes, more players' with each other's machines;
  it checks the holes' order and the score card's table too. Run it after changing the hole order, the score card or the course menu. About 18 minutes.
- `make profile`: hole 1's drawing on a Model B in jsbeeb, profiled by routine (`build/profile`).
- `make load_times` (`tools/loadtime.mjs`): where the waiting goes, boot to the first question, the last answer to hole 1 and
  each of `LOAD_HOLES` (default 1-3), the original disc and the improved one on each machine. About two minutes.
- `make flight_times` (`tools/flight_time.sh`, `flight_time.mjs`): the work in each step of the ball's flight, 4 shots on every
  hole, which has to fit in 20 ms for the ball's top speed; a B has 0.4 ms to spare. Run it after changing anything the flight
  runs: the pace must be the same on every machine. About a minute a machine on 16 cores.
- `tools/view_profile.mjs`: the improved game's hole 1 profiled by routine, for the load, the set-up and the drawing,
  on a 32K B or with sideways RAM. `tools/routine_check.mjs`: a maths routine against the original's on random inputs.
  `tools/point_check.mjs`: a point to the screen (L2007) against the original's, on random views and points.
  `tools/tree_check.mjs`: random trees against the original's. `tools/sort_check.mjs`: their sort, on random trees.
  `tools/pace.mjs`: the pace of the club menu, the aim, the ball's flight and the flashing messages, which must not follow the drawing's speed
  (`node tools/pace.mjs new swr2`; `orig b` to compare). Run it after making anything faster: no other check sees the pace.
  `tools/flight_check.mjs`: the ball's flight against the original's on one machine, every step's screen, and how often the ball
  blinks. Run it after changing the flight or its pace (it and `pace.mjs` play at `FRAMES` frames a step, env, 1-5: the player's choice of ball speed, 5 to 1, default the fastest, 1).
  `tools/screen_png.mjs`: a saved screen (`*.bin`) as a picture, and where another differs from it.
- `tools/ledger.mjs`: what each of C.CB's speed-ups saves (but the fill), on its own and left out (the ledger in
  `docs/plan.md`), about a minute. A new speed-up needs a line in it, saying how to turn it off.
- `make draw_stats`: counts for the same drawing (triangles, rows, pixels, OSWRCH calls).
- `make clean`.

## Recordings

`recordings/` holds the original game's side of `make views` and `make rounds` (`tools/recordings.sh` says what is in it),
so a new clone or worktree can run the full check (the command is in `docs/plan.md`) at once, in about 50 minutes on 16 cores, `make views` and
`make rounds` some 17 of them. Recording it all again takes some 100 minutes more.

- **Changing `tools/beeb.mjs`, `views.mjs`, `round.mjs` or `package-lock.json` (so jsbeeb), even a comment, puts them out of
  date**, and the next `make views` and `make rounds` record them again. So don't touch those files in passing: put a
  new tool's helpers in the tool.
- After such a change, once it has settled, run both with no subset chosen and commit what changed in `recordings/` with
  it. Usually that's only the `stamp` files. If a screen (`*.bin`) or `shots.json` changed, the harness now plays or sees
  the original differently: find out why before committing. Don't commit recordings while the harness is in flux.
- **A new question in the front end** (`src/boot.6502`) is such a change: the harness has to answer it. Give `beeb.mjs` a constant for the answer, as `HOLES_18` and
  `BALL_SPEED` are, and put it in the keys of `startHole1`, every tool that types its own (`grep -l typeKeys tools/*.mjs`) and the Makefile's `load_times`.
- They are the original game's, so a change to the improved game never changes them. Never edit them, or a stamp, to
  make a check pass.
- They have no screenshots; `tools/screen_png.mjs` makes one from a screen. When a view differs:
  `node tools/screen_png.mjs build/views/new/main-C-swr2/01-0.bin build/work/diff.png recordings/views/main-C-b/01-0.bin`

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

## Skills

`.claude/skills/` holds Rich Talbot-Watkins's `beeb-baron` (a submodule: write and review `.6502` the way it says,
but this project's own files win where they differ) and seven skills copied from Kieran Connell's beeb-port-kit
(`submodules/beeb-port-kit`): `beeb-identical-build`, `beeb-cycle-timing`, `beeb-buffer-oracle`,
`beeb-oracle-harness`, `beeb-ram-hunt`, `beeb-dataflow`, `beeb-target-matrix`. The kit is about porting games to the
BBC; this project rebuilds a BBC original and improves it, the job in its `PORTING.md` §2.1c (Stryker's Run). Its
advice is advice: this file and `docs/` hold this project's way.

What the skills look up, for this project:
- **Targets**: Model B with 32K and DFS (jsbeeb `B-DFS1.2`, which has sideways RAM in banks 0-7 unless
  `tools/beeb.mjs`'s `open()` takes some or all of it away, as `openMachine("b")` does), the must-have; Master 128 (`Master`). The original
  Master build (C.CB) used sideways RAM banks 4 and 5; the improved C.CB runs on any machine where the front end
  finds a sideways RAM bank. NMOS opcodes only, in both.
- **Build**: `make` (assembles and checks), `make disc` for `build/disc/holedout.ssd`.
  Symbols: `build/asm/main/b/symbols.json`, `build/asm/main/master/symbols.json` (C.CB, every machine
  with sideways RAM) (the improved game; the original's are under `build/check/`); listings `asm.lst` beside them. The same label has
  different addresses in the two builds, so name the build when quoting one.
- **The kit's tools**: run them in place from `submodules/beeb-port-kit/template/tools`, e.g.
  `listing.py symbols build/asm/main/b/symbols.json L1A9F`, `listing.py stream build/asm/main/b/asm.lst`. Its `harness.mjs`
  and the others load jsbeeb their own way; this project's harness is `tools/beeb.mjs`.
- **Oracles**: `make check` (byte for byte against the originals), `make views` (every view, tees and shots, against
  the original discs), `make rounds` (whole rounds), `make shift_test` (relocation), `make profile`
  and `make draw_stats` (hole 1's drawing), `make brk_check` (the BRK trap), `tools/hole_view.mjs` (any hole drawn
  by the original game from its tee, checking the course data's reading), `tools/club_distances.mjs` (each club's
  carry and total, played in the original game on a made-up open hole, no wind). The original disc,
  `orig/hfe/Holed_Out_FSD0121_1.hfe`, run in jsbeeb, is the reference for behaviour.

## Tom's preferences (from earlier sessions)

- Everything generated goes under `build/`; nothing generated anywhere else (scratch in `build/work/`). `recordings/` is
  the one exception (Tom, 2026-12-16).
- Tools the build needs come as submodules built by `make` (Baron, zx02), not as binaries to install.
- The pace of play (the flight, the aim, the menus, the messages) must be the same on every machine; only the drawing of the
  course may differ (Tom, 2026-12-17).
- Use the latest versions of tools when adding or refreshing them (jsbeeb, Baron), pinned exactly.
- `orig/` is committed: these images have long been freely redistributed; deal with any complaint if one comes.
- b2's debugger (label formats etc.) isn't a concern for now.
- Don't test on OS 0.10 (useless and known to be buggy) or the US Model B (nobody uses it) (Tom, 2026-12-17).

## Git

- `README.md` is Tom's: don't write or edit it; suggest changes instead.
- Work on a branch per piece of work (reassembly, loader/compression, renderer), committing each change separately
  once it's built and checked, without asking. Merging into `main` needs Tom's agreement every time. Don't push
  unless asked.
