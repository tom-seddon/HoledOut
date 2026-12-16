# Plan: where the work stands, and what's next

Written 2026-12-13 for a new session to pick up from. Read `CLAUDE.md` first for the
layout, build and rules, and `docs/analysis.md` for the findings and measurements; this file is the state and the
next steps, and should be kept current (cut what's done, add what's decided).

**Where things stand (2026-12-16):** everything is merged into `main`, the latest the ball's flight at 40 ms a step, `make load_times`
mended, and the new 1-bank. There are three ways it runs: the 32K B (C.CD), **1-bank** (one bank of sideways RAM: the fast renderer in it, each
hole off the disc) and **2-bank** (the course in the second bank too), the last two the same files. Until 2026-12-16, 1-bank was another build, the
course and a slower renderer in the one bank: **the old 1-bank**, below. Nothing is pushed unless Tom asks.

**The full check** last passed at cd152e6, the last change to the code (2026-12-16): 2,160 views and 3,040 round screens the same, in
15 minutes on 16 cores. The original's side of it is in `recordings/` (`CLAUDE.md`, "Recordings"). To run it, with the tree committed, from the repository's root, in the background:

`mkdir -p build/work && (make && make disc && make shift_test && make views && make rounds) > build/work/full.log 2>&1; echo "EXIT $?" >> build/work/full.log`

**Next, in order** (Tom, 2026-12-16):

1. **Tom tries 1-bank on his real Master** (`MAX_BANKS=1`; the disc is `holedout-1bank-perf.ssd` in `build/work/discs`, 1-bank's name while it was
   being tried): nothing since the flight has been on
   real hardware. The holes' loads are what to watch.
2. **What more 2-bank could do** with its second bank's spare room, to be decided.
3. Perhaps **the rest of the ball's blinking** (the top of a full drive: "The ball's flight", below), by plotting the ball directly from
   the bank. Tom: a possible thing for later.

The ball's flight is done, 40 ms a step (Tom, having played it and 60 ms), and merged.

What's left in the set-up and drawing ("For later") is noted, not to be done for now.

**Reading the rest:** the sections below are a record, oldest first, each true when it was written. Times, free bytes and disc
sectors in an earlier section are often overtaken by a later one: the latest are in "The two-bank build" ("Room now", and the
last full check's means) and the ledger. `bsw`, in the older ones, is now `swr1`.

**Open ends:** jsbeeb 3.4.0 is out and 3.2.0 is pinned: changing it means recording everything
in `recordings/` again.

## The goal

1. **One disc**: compress so the main game and both extra course discs (six courses) fit on one 40 track single
   sided DFS disc (398 x 256 = 101,888 bytes usable, 31 files at most).
2. **Faster redraw**: the hole view takes ~20 s to draw on a Model B after each shot.

The 32K Model B with DFS must keep working. Extras that need a Master, sideways RAM or a second processor are fine
on top. The 32K B needn't get every speed-up (Tom, December 2026): improvements that need sideways RAM, for room or
for tables, are fine as long as the plain B still plays as well as it does now.

## Done (all on `main`)

- HFE originals decoded (`make orig`): no protection; code identical across the three discs apart from course
  names.
- Analysis and profile of hole 1 (`docs/analysis.md`): where the 20.47 s goes (span fill 39%, MOS 25%, edge walk
  17%, span clear 11%); the Model B's course start `*SAVE`s the 18 holes as `M.A`-`M.R` (~30 s, disc must be
  writable); ZX02 sizes.
- Byte-for-byte reassembly in Baron (`src/`, `make check`): C.CD and C.CB from one source (`MASTER`), DRIVER,
  DRIVER2, FFEE. Relocatable as far as tested (`make shift_test`: hole 1 identical on a B and a Master with 37 bytes
  of padding).
- Tooling: jsbeeb harness with BRK trap (`tools/beeb.mjs`), profiler, disc builder, Baron/zx02/beeb/beeb-port-kit
  submodules, skills in `.claude/skills/`.

## Done on `renderer` (merged into `main`)

- All three discs from source (`DISC`: only the course names differ) and an `ORIGINAL` flag: `make check` proves
  `ORIGINAL=1` byte for byte against every disc; the improved game (`ORIGINAL=0`) is `build/asm/NAME/`, and
  `make disc` puts it on copies of the three discs.
- `make views` (`tools/view_check.sh`, `tools/views.mjs`): every hole of all six courses on a B and a Master, the
  view from the tee and after each of 4 shots (`VIEW_SHOTS`), improved against original, byte for byte: 1080 views,
  61 of each machine's 540 on a green. The shots are played by keys pressed from inside the game's key poll at given
  places in its loops (club menu, aim loop, power loop, the scores after holing out), so both builds play the same
  shots whatever the drawing costs; each hole starts from a fixed random seed (&68-&6B, which the BASIC front end
  sets from TIME, so it differs between discs: before that, greens' slopes differed). A view is done when the game
  first polls the club menu, or on a green the aim loop; the times are from the hole's load or the shot's last key,
  so after a shot they include the flight. The original's views are kept (in `recordings/views` now). One emulator per CPU:
  more emulators than CPUs bring it to a standstill.
- `L1990`'s side lines end just below the screen: B 25.65 s -> 23.30 s a hole, Master unchanged (its MOS clips).
- The span tables keep a dirty range (`span_dirty_min`/`_max`, &9D/&9E): the clear clears only the rows written
  since the last one (and max rows 0 and 1, which `L1C20` can write at a stale row), each edge widens the range, the
  fill stops after its last row, and start-up, every shot (`L12AB`) and the B's hole load mark the whole table.
  B 23.30 s -> 19.80 s, Master 19.32 s -> 15.87 s (means over 108 holes; with `SPAN_CHECK=1` no row outside the
  range was ever dirty).
- Room: the start-up code (`startup`, run once from `L1143`) sits after &4100, in the file but where the first hole
  loads over it; `L3B7F` (18 bytes, a value per hole) lives at &03A1. DRIVER is assembled with the B and shared by
  both machines, so what it calls in C.CD (`L1100`, `L1124`, `L1134`, `L1143`) must stay put in both: an `ASSERT`
  checks it in the improved game.
- The fill starts at the first dirty row (`fill_skip`, whole character rows at a time) and writes whole bytes in the
  middle of a span (`fill_byte`) rather than a pixel at a time.
- Edges are walked a row at a time (`edge_row`, `edge_step`): when x moves more than y only each row's first and
  last points are stored (`edge_store`), the walk stops above the tables, and one inline loop serves both kinds of
  edge.
- The panel's text printer clears each character's cell straight on the screen (DRIVER's `L06E6`), clipped to the
  panel's graphics window as the MOS clipped it, and prints a space with VDU 5 so the graphics cursor moves as
  before. To make room, `L053B`, `L0707` and the VDU strings `L07A2`/`L07B2` moved to &0880-&08BF (the MOS's
  printer buffer), which both C.CD and C.CB fill at start-up. DRIVER loaded its strings' addresses as numbers
  (`LDX #&CC : LDY #&05`): they have labels now (`str_iron` and so on).
- `make disc` takes each file's start address from the build (DRIVER's is now &07C7), and `make shift_test` runs
  again.
- Times with the shot views (means; the tee from the hole's load to the club menu, after a shot from the last key to
  the next view, flight included): from the tee B 25.75 s -> 15.00 s, Master 19.40 s -> 11.94 s; after a shot B
  28.07 s -> 20.81 s, Master 25.21 s -> 21.09 s. Views after a shot gain less, partly because the flight is a fixed
  part of their time. Hole 1 on a B (`make profile`): 20.46 s -> 10.08 s.
- Free: C.CD 16 bytes below &4100, C.CB 9, DRIVER 3; &03B3-&03DF (45 bytes, the cassette filing system's
  workspace) unused.

## Done on `loader` (merged into `main`)

- `tools/loadtime.mjs` (`make load_times`): where the waiting goes, start to hole 1 and hole by hole, on the original
  disc and the improved one (`docs/analysis.md`, Loading, has the figures).
- The front end from source (`src/boot.6502`: Baron's `BASIC` block, the original's listing, byte for byte with the
  start stub), and an improved listing under `ORIGINAL = 0`: no course question (the game's menu asks), FFEE loaded
  once and first, no second CHAIN (the start sets OSHWM to &11, so BASIC's PAGE is where the file loads, and OLD
  repairs the empty-program mark BASIC puts there), SCREEN packed, a sideways RAM probe (`FNsw`, any machine: a bank
  with no ROM registered, no ROM header, and RAM at &BFFF), and R% loading C.CB (bank found, passed in &8F, which R%
  copies to &6F) or C.CD, spt and DRIVER itself.
- Course files (`src/layout.6502` says how it all fits): each course is `COURSE_SPLIT` files (default 2, halves),
  `H.CONE1`, `H.CONE2` ... `H.OWLE2`, each its holes as one ZX02 stream with the unpacking code behind
  (`src/course.6502`, the kit's depacker forked in `src/zx02.6502` with an early stop), built by `tools/mkcourses.py`.
  The game (`load_file`) turns the display off (CRTC R8), saves the panel's columns that the file will cover into
  the view below, loads the whole file into the screen with OSFILE at its own address, and calls its code, which
  unpacks in place and takes the hole wanted (C.CD: `COURSE_HOLE`, stopping once it is out) or all nine into a
  sideways RAM bank (C.CB: `COURSE_BANK`), then puts the panel back; `load_done` clears the view, turns the display
  on and marks the span tables dirty (the B's DFS puts its catalogue over them). Halves against thirds, measured: 0.2
  s a hole less in thirds, for 17 more sectors and 6 more files; halves kept.
- The course menu (all six courses) is a file per build, `H.MENUB` and `H.MENUS`, loaded at the start of every round
  into the view of the screen's bottom row, hidden meanwhile (CRTC R6 = 23). Both builds start a round there, as the
  Master's did; the B's round end no longer reloads the course from the front end's files. C.CB loads the course into
  sideways RAM only when it isn't the one already there (`bank_course`).
- BREAK (since changed: BREAK is the MOS's own now, see `break-handler` below): DRIVER pointed the MOS's BREAK intercept at &07E0 as a number, which stopped being `L07E0` when the renderer
  work moved DRIVER down a byte, so on `main` BREAK in play hangs the improved game. Fixed here (by label): BREAK goes
  back to the front end on all three machines, as on the original.
- C.CB is the sideways RAM build on any machine; jsbeeb's DFS Model Bs all have sideways RAM, so `tools/beeb.mjs`'s
  `open({ swram: false })` makes the plain 32K B. `make views` has three machines: `b` (C.CD), `bsw` (a B running
  C.CB, compared with the original on a B) and `master`.
- The disc (`tools/mkdisc.sh`): 21 files, 371 of a 40 track disc's 398 sectors, read only (nothing is saved).
  `tools/patchdisc.sh` is the old disc builder, which `make shift_test` still uses (the original game).
- `make views` (all of the above): 1620 views the same, every hole of all six courses on `b`, `bsw` and
  `master`. Means from the tee (from the hole's load): b 25.75 s -> 12.65 s (15.00 s before the loader work: each
  hole now loads in ~2.3 s rather than ~4.1 s), bsw 11.61 s, master 19.40 s -> 11.94 s. After a shot, unchanged by
  the loader: b 20.81 s, bsw 20.79 s, master 21.09 s.
- Room after this: C.CD 75 bytes free below &4100, C.CB 48. The loading code is in the game (below &4100), not the
  stack page; the loading borrows zero page &A0-&A7 (the NMI workspace) and the menu &9F.

## More on `loader`, and the fixes after it (merged into `main`)

- Checked: quitting a round (CTRL+Q at the scores, `L11E8`) brings the menu back, and another course then loads
  and plays, on a B and a Master. Starting a new round from `M1165` also works, with another course or the same one
  again. BREAK at the menu goes back to the front end (B and Master; not since `break-handler`).
- Checked (before `break-handler`): BREAK while a course file loads (in its OSFILE, display off, and in its unpacking) brings the front end
  back, and the game then plays, on a B and a Master. A write-protected disc plays to hole 1 on a 32K B and a Master
  (jsbeeb does enforce the protection: `*SAVE` there gives "Disk read only").
- The target matrix (beeb-target-matrix skill; `tools/beeb.mjs`'s `open({ tube })` fits a second processor), each to
  hole 1's first triangle, the original disc against the improved:

  | Configuration | Original | Improved |
  |---|---|---|
  | Model B, DFS 0.90, 32K / with sideways RAM | plays | plays (C.CD / C.CB) |
  | Model B, 1770 DFS, 32K / with sideways RAM | plays | plays (C.CD / C.CB) |
  | Master, `*SHADOW` | the screen stays on the menu while the hole draws unseen | the same |
  | Model B with a 6502 second processor | doesn't start | doesn't start |
  | Master with a 65C102 second processor | doesn't start | doesn't start |

  Neither supports a second processor or `*SHADOW`; both could be added (the front end could turn the Tube off, or
  ask for it to be, and the game could select main memory for the display). Untested: other DFSs and MMFS (b2), the
  B+ and the Compact (b-em), real hardware.
- Checked: whole rounds (`make rounds`): one player on Cone Links, match play on Pine Isles and four players
  on Glen Aigre, each on `b`, `bsw` and `master`, played to the 18th hole's scores and on into the next round from the
  course menu that follows: 2280 screens the same, the original's against the improved game's (every view, every
  hole's scores, the next round's first view). After a match play round the next round starts with the other player
  and another wind: the original does the same (not a bug).
- `make rounds` times on 16 cores (jsbeeb runs ~10x real time on one): 100 min in all. The original's
  rounds, which choose shots by trial: one player 12 min, match play 42, four players 87 (before trials stopped at
  `L1198`, rather than at the next view, and before the improved game replayed the original's shots: 24, 117 and 218).
  The improved game's, replaying: 3, 7 and 13 min (before: 18, 84 and 162). The original's are kept (in `recordings/rounds` now) until the harness
  changes, so a run for a change to the game takes ~13 min (and the whole check, views and all, 16-25). Every course (`ROUNDS='$(ROUNDS_ALL)'`, 18 rounds on each
  machine): about 35 core-hours the first time, so ~2.5-3 h on 16; ~7 core-hours, ~30-40 min, after that.
  Untried yet.
- Packing C.CD and C.CB: done on `two-bank` (below).
- Tom's try on jsbeeb (a B with sideways RAM), fixed on `loader-fixes`: the panel's bottom row went while the course
  menu showed (the menu was in the screen's bottom row, hidden by CRTC R6 = 23: it now loads at &4100); the course's
  name appeared in the panel before the display went off (now off first); CTRL+BREAK hung (BASIC with the screen
  output off: CTRL+BREAK reads the start-up options again, so nothing booted; the BREAK intercept now clears the boot
  bit too, and goes back to the front end). Checked: check, shift_test, views (1620), rounds (2280).
- Left as it is (Tom's choice, 2026-12-15): after a course file loads, the view is cleared and stays blank for ~2.6 s while the renderer
  sets up, before the first row is drawn (at each round's start with sideways RAM; at every hole on a 32K B). The
  original shows its "PLEASE WAIT LOADING" box over a blank view then. Options: the box again (~45 bytes), the
  display off until drawing starts, or leave it.
  On a 32K B, from RETURN at a hole's scores (measured, hole 1 to 2 of Glen Aigre): the improved game has the
  display off for 2.2 s (the hole loading into the screen), the panel over a blank view for 2.9 s, then draws (the
  view done at 17.2 s); the original keeps the scorecard up for 7.6 s while it loads from disc, then draws over it
  (32.6 s). Tom didn't notice the blank view in play.
- Fixed on `loader-fixes` (Tom noticed it on a 32K B; the original does the same): while a hole's first view was
  drawn, the panel's slope, club, score and range were still the last hole's last shot's; the game updates them only
  after the drawing (L2DAC, L048F, L1134). Now `clear_boxes` clears them at each hole's start (a B: in `load_done`,
  before the display comes back on; C.CB: after L2F0B, as its holes come from sideways RAM) by CLG in graphics windows
  inside the boxes' borders: L2EF9's own window for the slope's box (label and dial), and `new_hole_boxes` for the
  club, the score and the range's number. The "RANGE" label stays (it isn't printed again after the first hole); the
  slope's label is (WIND or SLOPE, by L2DAC each turn). 47 bytes in C.CD, 50 in C.CB. Room now: C.CD 49 bytes below
  &4100, C.CB 15.
- BREAK, on `break-handler` (Tom's choice): BREAK behaves as the MOS has it. The original pointed the BREAK
  intercept at `L07E0` (MODE 7 and the screen output off, hiding the MOS's start-up message until !BOOT's `*FX3`),
  and its front end and game start-up set `*FX255` so that BREAK alone rebooted the disc: nothing of the game was
  kept (the front end loads it all again). The improved game has neither: BREAK in play gives BASIC's prompt, and
  SHIFT+BREAK boots. The intercept's removal frees 54 bytes of DRIVER (it ends at &07CA, shared by both builds, so
  code both use could move there). Left as they were: `*FX200` (the front end's 3: BREAK clears memory, ESCAPE off;
  the game's 1: ESCAPE off) and !BOOT's `*FX3`. After BREAK, MODE 7 keeps the front end's `*TV252,1` (R7 &18, on
  the last displayed row, R6 &19): jsbeeb's B then draws the text unevenly, a jsbeeb bug (any `*TV252` then MODE 7
  does it; 253-255 don't; Tom's Master 128 shows `*TV252` then BREAK as normal):
  https://github.com/mattgodbolt/jsbeeb/issues/2127. A Master keeps MODE 1 (its soft BREAK keeps the mode). Checked: check, shift_test,
  BREAK and CTRL+BREAK in play on b, bsw and master.
- Not a bug: a `make views` log had the B's Pine Isles job stuck at hole 16's fourth shot (the game waiting at the
  scores, `L11E8`), on both discs. Those logs dated from before f252d58, the commit that finished `views.mjs`'s
  shot playing. Rerun with the current tools, on two machines, all 90 views of that job match, and the
  emulator gives the same times on both machines. An old log in `build/views` can outlive the run that wrote it, so
  check a log's date before reading anything into it. `view_check.sh` now stamps each run's views with the harness
  and emulator that made them (`stamp`), and makes the original's again when that changes, rather than comparing
  with views an older `views.mjs` played.
- Econet: the loading borrows the NMI workspace (&A0-&A7) between filing system calls. Econet's NFS may keep an NMI
  handler installed between file operations, so look at this again if Econet matters (noted in `src/layout.6502`).
- The extend-the-shift-test item below now covers `ORIGINAL = 0`'s new code too: it only runs hole 1 of the original.

## Done on `maths` (merged into `main`): speed for the 32K B within its RAM

- Where a view's time goes now, hole 1's tee view on a 32K B from the course key (`build/work/prof/view.mjs`, a
  scratch script: by phase, each routine's time with the MOS's charged to its caller): before this branch, load 1.22
  s, set-up before the first PLOT 2.90 s (multiply and divide 1.4 s, panel printing 0.35 s), drawing 10.09 s (edges
  2.6 s, fill 2.5 s, the triangles' VDU through the MOS 1.6 s, panel printing 1.1 s, multiply and divide 0.5 s, IRQ
  0.3 s).
- RAM free in play on a 32K B: C.CD 36 bytes below &4100, C.CB 2, DRIVER 10, &03B3-&03DF (45), the stack page below
  &01AF in principle. Page &0C isn't free: it holds the panel's font (junk there changes every panel). Too little for
  tables (a multiply table is ~1 KB); a B with sideways RAM could have them.
- Room: the new-hole boxes' clearing (30 bytes of VDU and its loop) moved to DRIVER, freed by the BREAK intercept.
- The multiply (`L2303`, 24 x 24 bits; 1684 calls in hole 1's tee view, multipliers mostly 9-14 bits, a third 0): a
  byte of the multiplier at a time, zero bytes skipped. 1.38 s -> 0.58 s.
- The divide (`L2259`, 32 / 32 bits; 610 calls, dividends mostly 20-23 bits): a zero top byte moved up rather than
  shifted 8 times. 0.83 s -> 0.67 s.
- Each checked against the original's routine on 3000 random inputs (`build/work/maths/multest.mjs`, scratch: both
  discs run to the club menu, the routine called with the same inputs, every byte it changes and every register
  compared; a deliberate fault shows), then: check, shift_test, views (1620), rounds (2280). Means from
  the tee: b 12.71 -> 11.82 s, bsw 11.68 -> 10.80, master 12.00 -> 11.11; after a shot: b 20.80 -> 19.55, bsw 20.79
  -> 19.42, master 21.09 -> 20.13.
- Next, by the profile: the panel's text straight to the screen from its font in page &0C (~1.4 s a view, in
  DRIVER, where the old printer's code would make room), then the triangles' PLOTs straight to the renderer rather
  than through OSWRCH (up to ~1.6 s; the MOS's graphics cursor must end up the same). The divide could skip leading
  zero bits too, given room.

## Done on `speed` (merged into `main`; Tom's choice, 2026-12-15): the rest of the 32K B's speed-ups, one branch, a commit each

Tom's list, in order: 1. the panel's text straight to the screen; 2. the triangles' PLOTs straight to the renderer;
3. a faster edge setup; 4. the fill's single pixels at the ends of spans; 5. the divide skipping leading zero bits, if
room is left. Every view stays byte for byte the original's. The blank view after a hole loads on a 32K B (above,
"Left as it is") stays: the speed-ups shorten it. Hole 1's tee view on a 32K B, from the course key: 12.17 s before.

- Harness: a faster menu reaches the hole's load (`L2F0B`) while `type()` is still typing the course key, so
  `views.mjs` stops the typing there and empties the keyboard, and `round.mjs` sets up its hole hook before choosing
  the course (counting loads only from the course key on).
- 1, the panel printer (DRIVER's `L0646`, `put_char`): each character straight onto the screen from its font
  (OSWORD 10), clipped to the panel's window as the MOS clipped it; the ball (&9F) is defined only when it changes
  (`L053B`, `panel_def`). Each character's VDU 26 and 24 stay, so the MOS's windows and cursors end up the same.
  24,922 -> 9,368 cycles a character; checked by recording every call's entry and exit (registers, flags, zero page,
  VDU variables, the panel's screen and page &0C) in the old and new builds: the same but for scratch. Hole 1 12.17 ->
  11.17 s.
- 2, the PLOTs (`plot_wrch`, in page 1, which start-up points WRCHV at): a VDU 25 that starts a command is held, and a
  move (4) or one of the game's own codes (&D0 on) is done as the MOS does it: the graphics cursor, the point in
  pixels, then a move's cursor shift or VDUV (`L1A9F`) with the code; anything else goes to the MOS as it came.
  OSWRCH's registers and flags are kept as the MOS leaves them (measured: N and Z from A, C and V clear). Checked:
  at every VDUV call of hole 1's tee view (893) the MOS's cursors and points (&0310-&0327) and the game's zero page
  are the old build's, but for the VDU queue's leftovers. Page 1 below &01A0 is free in play: nothing else writes
  there (B, B with sideways RAM, Master; rounds with the next round's menu and load) and the stack's lowest is &01B8.
  Hole 1 11.17 -> 10.86 s on top of the panel.
- 4, the fill's ends (C.CD only): a row's partly covered bytes at the ends take their pixels together (`fill_merge`,
  in &03C5-&03DF, with masks in the low section) and the bytes between are stored whole, rather than a pixel at a time
  with a test for a whole byte at each; the outlines (`L1C01`) and pixel 255 as before. Hole 1 10.86 -> 10.36 s.
- 3, the edges (C.CD only): the commonest step, x moving within a row, has its add inline. Hole 1 -> 10.16 s. A
  faster x-major walk (a row's run at a time, or separate loops for each direction) would save ~0.4 s more but needs
  ~35 bytes that C.CD hasn't got.
- 5, the divide: not done, for want of room. Skipping the steps that can only shift (as many as the divisor has bits,
  less one) would save ~0.27 s of the set-up.
- C.CB (any machine with sideways RAM) got 1 and 2 but not 3 and 4 here, for want of room: see the next section,
  which moves its renderer into the course's bank.
- Checked: each change by `make check` and the first holes' views; the panel alone and the whole branch by the
  full check (check, disc, shift_test, views 1620 the same, rounds 2280 the same). Means over every view, from the tee:
  b 11.82 s (after `maths`) -> 10.72 (the panel) -> 9.22, bsw 10.80 -> 9.72 -> 8.78, master 11.11 -> 9.92 -> 8.69
  (the original: b 25.75, master 19.40); after a shot: b 19.55 -> 17.65 -> 15.73, bsw 19.42 -> 17.52 -> 16.15,
  master 20.13 -> 18.03 -> 16.15 (the original: b 28.07, master 25.21).
- RAM now (with the club menu's pace, below): C.CD 2 bytes free below &4100, DRIVER 1, the low section 0, page 1
  &019B-&019F (the hook is &0100-&019A, its `guard` &01A0), page 3 &03DC-&03DF. C.CB: see the next section. Pages 9-&0BDF hold the golfer's sprites (`SPT`), not free.

## Done on `speed` (merged into `main`; Tom, 2026-12-15): C.CB's renderer in the course's sideways RAM bank, and faster than the B's

Tom: "the sideways RAM version should ideally end up faster than the unexpanded version". A course is 18 holes of
&300 bytes unpacked, so its bank always has &B600-&BFFF (2,560 bytes) free; C.CB's renderer and its new speed-ups go
there. The disc had 24 sectors free; the bank's code, `C.SWR`, is at most 10.

- `src/render.6502` is the renderer (`L1A8F` to the end of the edge walk), moved out of `holedout.6502`: C.CD and
  the original builds `INCLUDE` it in place, C.CB in the section `bank` (org `BANK_CODE` = &B600, written as `C.SWR`;
  the other builds write it empty). `layout.6502` works out `BANK_CODE`, `BANK_PAGES` and `BANK_ROWS`.
- Start-up (C.CB) loads `C.SWR` into the screen (keeping the panel's columns of the rows it covers in &4100 up), pages
  in the bank (`M2EE9`) and leaves it paged in for good, copies the code to &B600, and puts the screen back. The MOS
  pages back &F4's bank after its calls. VDUV still points at `L1A9F` in main RAM, a stub that pages the bank in
  again and jumps to `bank_vduv`.
- In the bank, each a commit, checked as below:
  - edges with x moving more than y and a major delta up to &7FFF, and edges with y moving more and a delta up to
    &80, a row at a time (`edge_fast`, `edge_fasty`); only deltas of &8000 or more step a pixel at a time (none in
    hole 1's tee view);
  - the fill: a row's whole bytes stored by an unrolled run (`fill_cols`, entered at the first column with an RTS
    planted after the last), its ends merged as C.CD's are, its colours worked out once a triangle;
  - the trees' sort (`L1F96`) an insertion sort (`sort_trees`);
  - the divide (`L2259`) starts with the divisor and dividend lined up, skipping the steps that can only shift
    (`div_bank`; tested on 3000 cases against the original: the same, 2375 -> 1134 cycles on average).
- In C.CB's main code: `L19D2`, `L19F0` and `L19DC` hand their PLOTs to `plot_wrch` without the OSWRCH calls for
  VDU 25 and its first bytes; and OSWRCH goes first to `wrch_cb`, which drops the panel printer's VDU 26 and VDU 24
  when they would set what the last ones set, with nothing sent between (and a VDU 5 in VDU 5 mode).
- Checked so far (Tom wanted shorter checks this time): after each step, `make check` and the short views, 108 the
  same: Cone Links 1-9 and Eagle Park 1-3, from the tee and after two shots, on b, bsw and master. That is now `make
  views_short`. (The commits call those courses Glen Aigre and Eagle's Nest, wrongly, and their means after a shot are
  ~0.7 s low, old and new alike: the script counted views that end on a green as 0 s. Their tee means are right.)
- Means on that set, from the tee / after a shot (a tee view's time runs from the hole's load, a shot's from its last
  key, so with the ball's flight):

  | | original | now | times as fast |
  |---|---|---|---|
  | b | 25.15 / 27.51 s | 9.41 / 15.89 s | 2.7 / 1.7 |
  | bsw (the original on a B) | 25.15 / 27.51 s | 6.33 / 14.15 s | 4.0 / 1.9 |
  | master | 18.86 / 24.72 s | 6.16 / 14.08 s | 3.1 / 1.8 |
- The club menu and the aim had no pace of their own but the drawing (Tom: the club menu's key repeat "feels much too
  fast"). A step with a key held, original -> faster drawing: the club menu 298 ms on a B (225 on a Master) -> 65 (34
  with sideways RAM), the aim 60 -> 40 ms on all. Now the club menu waits for vsyncs after drawing (`club_pace`, at
  &1146 for DRIVER's call) to 300 ms a step on all, and the aim waits for 3 vsyncs rather than 2, 60 ms as before. The
  power meter waits for a vsync each turn and is as it was. The ball's flight is quicker, 100 -> 80 ms a step: kept so
  (Tom: leave it faster, as long as the checks don't mind; they don't, as the views and rounds compare the screen
  when the game first polls the keys in its club menu or aim loop, and replay the shots by those loops' turns, not by
  time). `tools/pace.mjs` measures all three: run it after making anything faster. That first poll now comes after the menu's first wait, so the harness's view times rose ~0.3 s with this.
- **The ball could fly faster still** (Tom: "the ball has always felt a bit slow"): done on `flight`, 40 ms a step: "The ball's flight",
  below.
- The outlines' pixels (when L1C07 is a NOP) drawn in the bank's row loop, as `L1C01` draws them, rather than by
  `fill_atm` and `L1C01` for each: bsw tee 6.45 -> 6.33 s, master 6.32 -> 6.16 (the short set's means, with the
  club menu's pace in them).
- The full check (2026-12-15): every view and round screen the same. Means over every view (108 from the tee, 432
  after a shot), from the tee / after a shot: b 9.49 / 16.06 s, bsw 6.47 / 14.12, master 6.33 / 14.02 (the original: b
  25.75 / 28.07, master 19.40 / 25.21).
- Room now: the bank 387 bytes free (&BE7D-&BFFF), C.CB's main code about 425 below &4100. Nothing more
  is planned for one bank: a table multiply needs ~1 KB, so it's for two banks (Tom).

## Done on `two-bank` (merged into `main`): a build for two sideways RAM banks, as planned (Tom, 2026-12-15)

This is the plan, marked with what was done; "The two-bank build", below, is what was built. 32K of sideways RAM (two banks) is common on a B, and a Master 128 always has it (banks 4-7; the original
C.CB used 4 and 5). The second bank is for more speed. The three builds: the 32K B (C.CD), one bank (C.CB, 16K) and two
banks (32K). There's no Master version as such (Tom): the Master runs the two-bank build. The checks call
them `b`, `swr1` and `swr2`, with `master` the two-bank build on a Master.

- **What a second bank is for.** Only one bank is paged in at &8000-&BFFF at a time, so code in one can't read tables
  in the other without paging. But the course's bank is used in three places only (checked in the source): `L2F0B`
  copies a hole from it to &4100, the menu's `bank_file` loop has `COURSE_BANK` unpack a course into it, and the
  renderer's code in it. The first two run from main RAM, and put back the bank that was paged in. So the second bank
  can stay paged in through play, and all 16K of it is free for code and tables: `render.6502` and all C.CB has in
  its bank now, and more.
- Done on `two-bank`: the bank is two variables now, `course_bank` (for those two) and `code_bank` (the renderer's, for
  `L1A9F`'s stub and the start-up), in C.CB itself: with one bank both are the same number, so the same C.CB runs on
  either, with the renderer still at &B600 of its bank. With two, &8000-&B5FF of the code's bank is free.
- **What could go there, as first thought of** (since done, all but the reciprocal table, in some form) (`tools/view_profile.mjs`, hole 1 from the tee on bsw: set-up 1.58 s,
  drawing 5.67 s, of which 0.27 s is the club menu's wait):
  - a table multiply (quarter squares: ~1 KB for 8 x 8 bits). The multiply (`mul_shift`, `mul_bit`, `mul_byte`,
    `mul_next`) is ~0.24 s of the set-up and ~0.06 of the drawing;
  - the divide (`L2272`, 0.17 s of the set-up) with a reciprocal table, or its steps unrolled;
  - the span clear (`span_clear_loop`, 0.1 s) and more of the fill (~1.2 s in all) unrolled;
  - the PLOTs from `L19D2`, `L19F0`, `L19DC` and the other places that send points (`L1E14`, `L1EC5`) straight to the
    renderer: `plot_wrch` ("?" in the profile: page 1 has no labels there), `wrch_cb` and the MOS they pass on to are
    ~0.8 s of the drawing. The MOS's graphics cursor must end up as it would have;
  - the projection (`L23E6`) and whatever else the profile shows.
  `tools/routine_check.mjs` compares a maths routine with the original's on random inputs.
- **The disc** (as it was: C.CD and C.CB are packed now, and 32 sectors free). 17 sectors are free (C.SWR takes 9). A third copy of the main code (C.CB is 48) or a whole bank's file
  (64) won't fit in 40 tracks. One way: C.CB's main code shared by both, calling the bank's routines through addresses
  the start-up sets, and a small file for the second bank, its tables worked out at start-up. Packing C.CD and C.CB
  (see "More on `loader`") would give more room. But Tom: an 80 track disc (`DISC_TRACKS=80`) would be OK, to be
  decided later, so the disc's room needn't shape the design.
- **The front end** (done on `two-bank`): `FNsw` (`boot.6502`) finds up to two banks, from 15 down, and passes both in
  &8F (&6F by the time C.CB starts): the first, for the code, in the low four bits, the second, for the course, in the
  high (the first again if there's only one). A second bank counts only if changing its &BFFF leaves the first's as it
  was, as a B without a ROM board ignores the top two bits of the bank number and one RAM shows up in four banks.
  `make bank_check` tries it on nine machines, that B among them.
- **Testing** (done, on `two-bank`): the checks' machines are `tools/beeb.mjs`'s `MACHINES`, opened by name
  (`openMachine`): `b`, `swr1` (bank 7 only), `swr2` (banks 6 and 1: not next to each other, so nothing can depend on
  that) and `master`. `swr1` replaces `bsw`, which had all of jsbeeb's eight banks; results before this name `bsw`.
  `make views`, `make views_short` and `make rounds` run all four: 2160, 144 and 3040 screens. Changing `beeb.mjs`, `views.mjs`,
  `round.mjs` or jsbeeb puts the recordings out of date: `CLAUDE.md`, "Recordings".

## Done on `two-bank` (merged into `main`): speed-ups every build or both sideways RAM builds can have

Each checked by `make check`, `make views_short` and, where said, the state at every call of the renderer.

- The background behind the view (`L19B6`) is written by one loop rather than a subroutine call a byte: all builds.
- C.CB's points straight into place: after `L19D2` or `L19F0`, the point from `L19DC`, the polygons' kept points (`L1A3A`,
  `point_second`) and the trees (`L1E14` on) goes into &0310-&0313 and `point_done` works out the pixels and moves the
  cursor or calls the renderer, all of what `plot_wrch` did byte by byte. Checked on 5 holes each of two courses: at
  every call of `L1A9F` the MOS's points and the game's zero page are the old build's, and so are the VDU variables at
  the end.
- The short set's means, from the tee / after a shot: b 9.41 / 15.89 -> 9.14 / 15.83 s, swr1 and swr2 6.33 / 14.15 ->
  5.76 / 13.96, master 6.16 / 14.08 -> 5.60 / 13.88.
- C.CB's edges with both ends on the tables (x and y 0-255) in bytes (`edge_in`, in the bank): X the pixel and Y the
  row, a loop for each of the four ways (left or right, more pixels or more rows). The others go the old way
  (`edge_out`). Checked by `make triangle_check` (14,000 random triangles). swr1 and swr2 5.12 / 13.76 s, master 4.95 /
  13.70. The one bank has 52 bytes left.

### The two-bank build (`C.SW2`)

- The aim (Tom, 2026-12-15): each version should justify the RAM it needs by being noticeably faster than the one below.
  One bank is taken as about as fast as it can be, with its 48 bytes left (38 now), and its speed is fine; the work was on
  two banks, whose lead over one was too small: 4.45 s from the tee against 5.19. It is 1.98 against 4.80 now.
- C.CB is one file for one bank and two (`make asm` compares them): what it uses in the bank is at fixed places at the
  bank's top (`layout.6502`: `BANK_VDUV` and the other JMPs, then the fill's variables), and the front end loads
  `C.SWR` (`BANK_CODE`, 10 pages above the course) or, when the course's bank and the code's differ, `C.SW2`
  (`BANK2_CODE`, 35 pages now); the start-up calls `BANK_INIT`. `C.SW2` is the same source with `-D BANKS=2`, in `build/asm/main/swr2`:
  `render.6502` with `bank2.6502` for its fill, and tables at &8000 up that `bank_init` works out.
- The fill (`bank2.6502`): tables by pixel for a span's masks, columns and offsets, and by row for its address; the whole
  bytes by a run of stores entered so as to end at the last (nothing patched), one copy of the row code for even
  rows, one for odd and one with the outline. Checked by `make triangle_check`.
- The multiply (`mul_tables`): quarter squares, 4 x 512 bytes; 970 -> 523 cycles on `routine_check.mjs`'s inputs (the
  original 1576). That check leaves V out now: nothing in the game tests it.
- The short set's means: swr2 4.42 / 13.39 s, master 4.26 / 13.35 s.
- The edges that leave the tables (`edge2.6502`, `edge_clip`; two banks only): where x moves more than y, a row's pixels are
  dx DIV dy or one more, so one division an edge and then the same short work a row, instead of a step a pixel; a loop each
  for the rows left of the tables, on them and right of them; rows below them stepped over, an edge wholly above or below
  left at once. Over 21 holes' tees (Cone, Eagle, Owlet): 0.53 -> 0.13 s a view of 4.35 (load not counted). On-screen edges are too
  short (6 rows, 16 pixels) for a division to pay: still 0.37 s a view.
- The divide (`bank2.6502`'s `div2`; two banks only): nine in ten are 3 bytes by 2 with a quotient of 7-10 bits (587 a view, over the
  same 21 tees), so the quotient's high byte is counted off and its low byte is 8 unrolled steps; the rest go to `div_bank`'s
  way. 1,432 -> 488 cycles on the game's own numbers. Only the quotient and &0328 are the original's: the five callers
  use nothing else, and `routine_check.mjs` compares only those for it.
- The outlined fill (two banks only): most of the fill's time (528 of 764 fills a view, over the same 21 tees). The outline is colour 3, so
  a row is one span, min to max + 1, its end bytes' outline pixels ORed into the colour: one write a byte, not two at each
  end. 282 -> 171 cycles a row, 0.55 -> 0.33 s a view. Same tables (`T_ORM` in place of `T_OA`), the runs packed closer.
- A point to the screen (`point2.6502`, `point`, L2007; two banks only): 16-bit sums in place of six multiplies of 24 bits by 24
  and two divides of 32 by 32. The multiplies by the view's numbers (the direction's sine and cosine, at most 256, and the scale)
  have their tables' places set once a view; along an axis (two thirds of points from the tee) half the products aren't needed;
  a tree's top has its foot's x and z, so reuses their results (a third of points). Anything unusual goes to the game's own
  code. 5,217 -> 1,437 cycles, 0.70 -> 0.19 s a view (269 points). `tools/point_check.mjs` compares it with the original's.
- The two lines down the sides of the view (`L1990`, twice a view; every build, as it's in the main code): the view's first and last
  pixel columns, now written directly; only their colour and the cursor's moves go to the MOS. 95,000 -> 6,900 cycles a
  call on a B: 0.18 s a view less on the three Model Bs, 0.04 on the Master, whose MOS clips the lines.
- Trees (`tree2.6502`, `tree`, L1DBE's loop; two banks only): two thirds of a view's triangles. A layer is symmetrical about its
  point with a level base, so its left edge gives each row's min and its right the max: both are stepped together by run
  lengths and each row filled as it comes, with no span tables, their compares or their clear, and no points through
  `point_done`. The trunk's two triangles are a rectangle. Partly off the tables, a layer goes the game's way. A random
  tree 43,000 -> 14,900 cycles (the original 233,000); hole views from the tee 2.75 -> 2.36 s. `tools/tree_check.mjs` compares
  random trees with the original's.
- The panel's characters (`put_char_fast`; with sideways RAM, one bank or two, as it's in the main code): the cell written a byte at a
  time, not a masked pixel, and `L076A`'s digits copied, not defined as a character and read back. 142 characters a view,
  0.36 -> 0.17 s. DRIVER, which has the old drawing, is the same file for the 32K B and full, so C.CB's start-up patches it.
- `misc2.6502` (two banks only): the view's background unrolled (0.086 -> 0.035 s a view), the trees sorted by a radix sort of 4 bits at a
  time (0.04-0.12 -> 0.02 s; `tools/sort_check.mjs`), and the panel's CLGs done here (0.09 -> 0.02 s).
- The distance's square root (`square_root`; with sideways RAM, one bank or two): a bit at a time, 4,300 cycles, where the
  original's 24 rounds of division took 65,000 (40,000 with the faster divide), twice a view. A square less 1, where the
  original's rounds never settle, is left to them.
- The disc was full (396 sectors of files, the most `ssd_create.py` takes on 40 tracks), so C.CD and C.CB are packed now
  (`tools/mkcode.py`): 12,627 -> 8,107 and 12,281 -> 7,802 bytes, 361 sectors of files, 35 free then. The front end's R% has FFEE's
  `unpack_file` (&A51) load each where it ends at &4400, the game's screen, and unpack it in place to &1100, before spt
  replaces FFEE at &900. The unpacker's zero page is &A0-&A7 now, as the course files', since the game's own is set up by
  then. Start-up takes as long as before, within 0.25 s: half of it is the drive starting.
  The full check passed on fd473d0: 2,160 views and 3,040 round screens the same, the times as before (15 min).
- Why two banks gained little over one at first, before the edges, points, trees and the rest (hole 1, set-up and drawing, to the club menu: 5.71 -> 4.93 s in the profile): only
  the fill (1.46 -> 0.87) and the multiply (0.60 -> 0.42) differ. The rest, 3.65 s, is the same code in both: edges 1.11;
  text and the panel, with the MOS's part 0.64; the divide 0.44; sending points and shapes 0.34; the perspective's other
  sums, the trees' lists and odds and ends 0.27; `club_pace`'s wait after the view is done 0.25; interrupts 0.15-0.18; the
  tree sort 0.10; the span tables' clear 0.09; the background 0.08; `L2D8E` (the panel's bottom row) 0.08; `L1A9F`'s own
  work 0.07. And the points and edges were sped up for one bank too. After a shot, much of the time is the ball's
  flight, paced on purpose.
- **Room now** (2026-12-16): C.CD 0 bytes (since the flight's change), DRIVER 1. About 1K of the bank: 798 bytes before its JMPs in `C.SW2`'s 35 pages (`BANK_PAGES`), and 192 below its
  generated code. C.CB's main code has 79 bytes, the disc 39 sectors (357 of 396 used).
- The bank's file loads before the title picture now (Tom's idea): `!BOOT` calls FFEE's `load_bank` (&A54) once `FNsw` has
  found the banks. C.SWR and C.SW2 are packed (2,558 -> 1,651 and 3,326 -> 1,963 bytes), load at &3000, where the picture
  then goes, with every colour black, and unpack straight into the bank. Before, the start-up loaded the file over the
  panel through 6 rows of the screen, so it couldn't be more than 15 pages; now it can fill the bank. The start-up only
  pages the bank in and calls `BANK_INIT`, whose tables need C.CB's and `low`'s. The first question comes 0.4-0.6 s later,
  the course menu 0.45-0.85 s sooner after the last answer. The disc: 352 sectors of files, 44 free. Checked: the title
  screen the same as before on swr1, swr2 and master; SHIFT+BREAK while the bank loads and in play, and BREAK in play.
  The full check passed on 7638fad: 2,160 views and 3,040 round screens the same, the drawing times as before.
- The full check passed on aa3797a (these edges and the divide): 2,160 views and 3,040 round screens the same. Means, tee /
  after a shot: b 9.35 / 15.97 s, swr1 5.18 / 13.62, swr2 3.73 / 12.44, master 3.60 / 12.36.
- The full check passed on 3971b47 (every speed-up in the ledger): 2,160 views and 3,040 round screens the same, and
  `make shift_test`, `brk_check`, `bank_check`, `triangle_check` and the point, tree and sort checks right. Means, tee / after a
  shot: b 9.18 / 15.85 s, swr1 4.80 / 13.17, swr2 1.98 / 11.38, master 1.99 / 11.38.
- What each is worth, in bytes and time: the ledger below.
- Checked when the two-bank build first ran: all nine of `make bank_check`'s machines, 3,000 triangles each on b, swr1 and swr2, 144 short views, and
  with the pace, `make shift_test` and `make brk_check` right. All 2,160 views are the same
  as the originals' (`make views`' set, on the build of a0d54d5). The whole rounds too: 3,040 screens
  the same (`make rounds`' set, the same build; 10 min with the originals kept).
- The full set's means, tee / after a shot (the original: b, swr1 and swr2 25.75 / 28.07 s, master 19.40 / 25.21): b
  9.35 / 15.97, swr1 5.19 / 13.62, swr2 4.45 / 13.14, master 4.31 / 13.06. On `speed`: b 9.49 / 16.06, one bank 6.47 /
  14.12, master 6.33 / 14.02.

### The ledger: what each speed-up takes and saves (2026-12-16)

For choosing what an alternative one-bank build would have. Times are seconds a view from the tee, the mean of 21 (7 holes each of Cone,
Eagle and Owlet, the hole's load left out; a redraw after a shot is the same work), on a B with two banks: all on 1.90,
one bank now 4.68. "Alone" is what it saves with every other one off, "left out" what leaving out just that one would cost.
Measured by pointing the bank's JMPs back at the old code (`tools/ledger.mjs`). Bytes are the code's, in the bank unless it says main, then tables and
workspace made at the start.

| | code | tables, workspace | alone | left out |
|---|---|---|---|---|
| Points to the screen (`point2`) | 1,073 + 306 (`div2_by`) | 2,048 (squares) | 1.03 | 0.51 |
| The fill, plain and outlined | 1,052 | 2,560 + 1,280 (runs) | 0.69 | not measured: ~0.08 for what isn't trees |
| Trees (`tree2`), with the fill's tables | 1,148 | 512 (runs) | 0.49 | 0.49 |
| Edges off the tables (`edge2`) | 1,057 | | 0.40 | 0.40 |
| General divide (`div2`) | 131 (+ `div2_by`) | | 0.30 | 0.00 |
| General multiply | 260 | (the points' squares) | 0.23 | 0.00 |
| Panel's text | 296 main | | 0.19 | 0.19 |
| Panel's clears | 274 | | 0.07 | 0.07 |
| Background | 218 | | 0.05 | 0.05 |
| Trees' sort | 479 | 832 | 0.05 | 0.05 |
| Square root | 112 main | | 0.04 | 0.04 |
| Side lines | about none, main | | 0.18 | (the old code is gone) |

- The text, the square root and the side lines are in C.CB's main code, so one bank has them already (the side lines the 32K
  B too).
- With the points done, nothing in a view needs the general multiply and divide to be fast: 391 bytes that could go.
- All of it, with the tables, workspace and the one-bank renderer's code it falls back on, fits one bank with about 1K over.
  So the bank itself doesn't force a choice on a one-bank build for speed only. Not tried, and C.CB's main code is the tight part: it
  would need C.CD's way of loading a hole, and has 117 bytes free.
- Not in the table: `bank_init`, 308 bytes, which makes the tables and the runs of code, and is needed by any of them.
- The middle way (below) can't have everything: a packed course is 6.9-10K, so most of this would have to go.

### For later: what's left in the set-up and drawing (Tom, 2026-12-16: noted, not to be done for now)

Tom has played the two-bank build: "really good, and noticeably faster to redraw", the trees above all, and more than good enough for now.
Worth another look some time, in case there are surprises.

Hole 1's set-up and drawing from the tee on swr2, the load and the club menu's wait (0.28 s) left out, is 1.89 s: trees 0.51, edges 0.31,
the other fills 0.24, points to the screen 0.10, the panel's bottom row 0.08, divide 0.07, interrupts 0.07, the span tables' clear 0.04,
the background 0.03, the trees' sort 0.02, the panel's clears 0.02; the rest, some 0.4, is the panel's text, the perspective's
other sums and the lists of points and shapes, in small pieces.

Candidates, with the most each could save (nothing built):
- The panel's bottom row (`L2D89`, `L2D8E`): 64 characters through the MOS, 0.08 s. Most of it could go.
- `point_done` (`src/holedout.6502`), after each point: 0.05 s. The span tables' clear (`span_clear_loop`): 0.04 s, perhaps half with blocks of 8
  unrolled, ~80 bytes. Perhaps 0.1-0.15 s for these and the bottom row together.
- Trees and edges are the biggest parts still, but have had their big gains. In edges, the first edge of a triangle without
  its compares was put at 0.026 s before the trees had their own code, so less now. Continued triangles (`&F6`)
  aren't used in the views, so there's nothing to save there.
- Not drawing, but a wait: `club_pace` also runs after the club menu's first drawing, 0.28 s from the finished view to the first
  poll of the keys. Skipping that first one would let a player start sooner.
- Room for any of it: see "Room now" above; the general multiply and divide could go for 391 bytes more.

After a shot the longest wait is the ball's flight, not the drawing, even at its faster pace: "The ball's flight", below.

### The ball's flight (2026-12-16, branch `flight`, merged; every build)

- A step of the flight (`L24B8`'s loop) is a fixed slice of the flight's time, whatever its pace, so a quicker step changes only how
  long it takes to watch: 100 ms in the original, 80 once the drawing was faster, 40 now (Tom: "a lot less
  floaty"). `FLIGHT_FRAMES` (make, 2 by default) is the frames a step: if players find it too quick, 3 makes it 60 ms. A full drive is 100-144 steps: at 60 ms 2-3 s shorter than at 80, at 40 ms 4-6 s shorter.
  Putts and the roll are the same loop, so quicker too; the golfer's swing (`L2422`, 80 ms a pose) is left as it was.
- The ball used to blink: it was rubbed out, the shadow's place worked out (4 ms on a B), and only then both drawn, so the beam
  passed a high ball while it was gone, one frame a step; worse the shorter the step (at 40 ms, every other frame). Both places are
  worked out before the vsync now (`flight_ball`, &AB-&AE, holds the ball's). Frames of a drive (power 55 / 60 on the meter's turns) with
  the ball or its shadow missing:

  | | original | 80 ms, before | 80 ms | 60 ms | 40 ms |
  |---|---|---|---|---|---|
  | b | 21 / 23% | 11 / 15% | 2% / - | 2 / 5% | 2 / 6% |
  | swr2 | 21 / 23% | 1 / 9% | 1% / - | 1 / 9% | 1 / 12% |

- What blinking is left is a full drive at the very top of the view, some 20 steps: the beam is there before the redraw ends, 3.6 ms
  after the vsync on a B, 4.1-4.3 with C.CB. That's four PLOTs (ball and shadow, rubbed out and drawn) of 0.9 ms through OSWRCH,
  and C.CB's filter in front of it is why two banks are no better. Plotting them directly would end it; C.CD has no room for that, C.CB might.
- There is no sound in the flight but a tree's, a splash's and the hole's, each sent once, so the pace doesn't touch it. (`L1659`, called
  each step, isn't a sound as these notes had it: it draws the golfer again.)
- The work of a step on a B ends 12.5 ms after the vsync at worst, then takes 11-16 ms before the next one waited for, so 40 ms fits
  on every machine, with 4-9 ms over in each frame. One step in 125-300 on a B takes a frame more, at any pace.
- `tools/flight_check.mjs`: 17 shots on hole 1, drives to putts that drop, against the original's: the screen after each of the 1,122 steps
  and where the ball stops the same, at 80, 60 and 40 ms on all four machines.
- The full check passed at 60 ms (f77f5ee) and at 40 (d0411b0): 2,160 views and 3,040 round screens the same, and `make shift_test`
  right. Means after a shot, at 80 / 60 / 40 ms: b 15.85 / 14.10 / 12.33 s, swr1 13.17 / 11.41 / 9.64, swr2 11.38 / 9.61 / 7.83, master
  11.38 / 9.61 / 7.84; from the tee as before.
- Bytes: C.CD's last 2 and 6 of code nothing reached (&296A), so **C.CD has none free now**; C.CB's main code 115.

### Loading, timed again (2026-12-16, merged)

`make load_times` had two faults, both the tool's: hole 1's load had begun before it looked for it, as the improved menu goes straight
on; and its idling loop, at &0100, overwrote `plot_wrch`. Seconds, in jsbeeb, the holes (1-3) each after 5 s with the drive stopped:

| | boot to first question | last answer to hole 1's first triangle | a hole's load | load to first triangle |
|---|---|---|---|---|
| original, B | 5.68 | 33.09 | 4.13-4.31 | 8.57-8.79 |
| original, Master | 32.86 | 3.25 | 0.01 | 2.82-3.15 |
| 32K B | 4.06 | 2.80 | 2.35-2.40 | 4.01-4.33 |
| the old 1-bank (`swr1`) | 4.66 | 3.39 | 0.01 | 1.22-1.48 |
| 2-bank (`swr2`) | 5.25 | 2.43 | 0.01 | 0.36-0.38 |
| 2-bank (`master`) | 5.63 | 2.29 | 0.01 | 0.36-0.38 |

### The new 1-bank (2026-12-16, merged)

It was called 1-bank-perf until it replaced the old 1-bank, so its option was `ONE_BANK_PERF`. The first points are as it was built, beside the old one.

- `make disc ONE_BANK_PERF=1`: a machine with one bank gets `C.SW2`, two banks' renderer, whole, and each hole comes off the disc, as on a
  32K B. With two banks nothing is different, and `C.SWR` isn't on the disc. Off by default, and then the disc is the same as without
  the option, byte for byte. C.CB is one file for one bank and two still: it loads holes when its two banks are the same one
  (`L2F0B`, `load_hole`). 36 bytes, so C.CB's main code has 79 free.
- `MAX_BANKS=1` uses one bank even where there are more, to try the one-bank builds, either of them, on a Master.
- It is faster than the old 1-bank everywhere, the holes' loads too, as the set-up and drawing after a load save more than it takes. Seconds, in jsbeeb:

  | on a B with one bank | the old 1-bank | 1-bank | 2-bank (two banks) |
  |---|---|---|---|
  | a hole's load, the drive stopped before (Cone / Owlet) | 0.01 | 2.33 / 2.57 | 0.01 |
  | from the load to the club menu (Cone / Owlet) | 4.94 / 4.74 | 4.32 / 4.48 | 2.00 / 1.93 |
  | after a shot, the flight with it (`make views`) | 9.64 | 7.85 | 7.83 |
  | last answer to hole 1's first triangle | 3.39 | 1.43 | 2.43 |

  What it costs is needing the disc in the drive through the round. What's below put the loads at ~41 s a round against the redraws'
  saving: that left out the saving on each hole's first view, which pays for them.
- So 2-bank's lead over it is the loads: ~2.4 s a hole, ~43 s a round, and no disc needed after the menu.
- Checked (7019f2e): `make views` and `make rounds` whole (2,160 views, 3,040 round screens the same), and again on a Master with
  `MAX_BANKS=1` (540 and 760); `make bank_check`, `shift_test`, `flight_check.mjs` on swr1 and swr2, `triangle_check` on swr1. Run any
  of them with `ONE_BANK_PERF=1`. A Master held to one bank: 2.93 s from the tee, 7.85 after a shot.
- The discs for Tom (`build/work/discs`): `holedout-1bank-perf.ssd`, 1-bank, and `holedout-1bank.ssd`, the old one (both `MAX_BANKS=1`), and
  `holedout.ssd`, the default, 2-bank where there are two banks (`holedout-2bank.ssd` is the default before the old 1-bank went).
- **It has replaced the old 1-bank** (Tom, 2026-12-16): `C.SWR`, the code only that used (its fill, the JMPs' other halves, `load_bank`'s choice
  of file), `ONE_BANK_PERF` and the build in `build/asm/main/swr2` are gone, and `build/asm/main/master` is the one C.CB, with its
  `C.SW2`, for every machine with sideways RAM. The disc is what `ONE_BANK_PERF=1` made, byte for byte, with `MAX_BANKS=1` too. What
  earlier sections say of one bank is of the build that went; its last commit is a910dbf.
- Checked again whole, with the tools changed to the one build (cd152e6): `make`, `shift_test`, `bank_check`, `triangle_check`, `make views`
  (2,160 the same) and `make rounds` (3,040), and on swr1 and swr2 `flight_check`, `point_check`, `tree_check`, `sort_check` and
  `routine_check`. Means from the tee / after a shot: b 9.19 / 12.33 s, swr1 3.06 / 7.85, swr2 1.98 / 7.83, master 1.99 / 7.84.
- The ledger can't measure the fill any more (its old code went with the old 1-bank): its line there stands as measured.

### One bank for speed only: the case for it, as it was made (Tom, 2026-12-15; done since)

This became 1-bank ("The new 1-bank", above, where the real times are). "Now" and "one bank" here are the old 1-bank.

Now one bank holds the course and some of the speed-ups, and two the course and all of them. Instead, one bank could hold
only the faster renderer (what two banks have now, `C.SW2`), each hole loading from disc as on a 32K B; two banks would then
add the resident course, so no loading during a round, and whatever further speed-ups need the room. Each version would
still use its RAM for something the player notices.

- For: redraws come in play, with the player watching; a hole's load comes between holes, where players pause anyway.
  Two players on a par 75 course: some 150 redraws against 18 loads.
- By the times so far: a load is ~2.3 s a hole on a B, ~41 s a round. Two banks' lead over one is 0.48 s after a shot: ~36 s
  a round for one player, ~72 s for two, so even the total time is about level for one player and better for more. The
  faster the two-bank renderer gets, the better this looks. `make views`' mean from the tee would look worse, as it has
  the load in it.
- Since the faster edges and divide, two banks' lead after a shot is 1.18 s (13.62 -> 12.44): ~88 s a round a player, so
  about twice what the loads would cost even for one player.
- With every speed-up in, the lead is 1.79 s (13.17 -> 11.38): ~134 s a round a player, over three times the ~41 s of loads.
- To do it: C.CB would need C.CD's way of loading a hole (`COURSE_HOLE`), in its main code.
- A middle way: one bank with the faster renderer and the course too, but packed, so no loading in a round with one bank
  either. The holes' streams (two halves a course, without `course.6502`): Cone 6,897 bytes, Pine 7,087, Eagle 9,514, Owlet
  9,739, Dune 9,876, Glen 10,012. `C.SW2`'s bank has 7,529 free, 6,144 of it in one piece (the rest between its generated
  code, which could move), so only Cone and Pine would fit now, and more speed-ups will take from that. It needs some 2.5K
  more for all six. Unpacking a half is quick (54 cycles a byte: under 0.2 s for all nine holes), but wants
  somewhere for the holes before the one wanted, as the stream copies from them: the screen, the display off, as now; and
  the unpacking code has to stay in memory.
- Since then the bank has filled: about 1K free, so a packed course would now push out most of the speed-ups (the ledger).
- The two-bank speed-ups are done, and their sizes and gains known (the ledger), so this is ready for Tom to decide.

## Done on `course-maps` (merged into `main`): the course data, and maps

- The course and hole data format, from the code that reads it: `docs/course_format.md` (where the courses are on
  each disc and in memory, a hole's trees, areas and fixed fields, the units: 16 to the yard, the cup at the origin;
  how areas become the view and the lie; what is still unknown).
- `make maps` (`tools/holemap.py`): every hole of all six courses drawn from above, SVG and PNG, in `build/maps`.
- `tools/hole_view.mjs`: the original game drawing any hole, its reading of the trees and areas compared with
  `docs/course_format.md`'s; the same, and the views matching the maps, for seven holes across the six courses.
- How far each club goes, at full power, no wind, on fairway: `docs/clubs.md`, measured in the original game by
  `tools/club_distances.mjs`; the table is on the maps' page too.

## Background: the first two pieces of work

Both are done and merged (the sections above say what was built); this is how they were planned, kept for how the
original works and for ideas not taken up.

### A. Loader and compression (branch e.g. `loader`)

What the original does:
- `!BOOT` is a `*RUN` binary (load &1A00, exec &3200): a stub at &3200 (OSBYTEs, MODE 135; not yet fully
  disassembled) then the BASIC front end (PAGE=&1100; text via `submodules/beeb/bin/BBCBasicToText.py`). It
  asks the questions and picks the path: Master (OSBYTE &81 says &FD/&F5, and OSBYTE &44 says banks 4 and 5 are RAM)
  `*SRLOAD`s both courses into banks 4/5 at &8000/&9B00 and runs `L. C.CB 1100`, `L. spt`, `*/ driver`; otherwise
  it asks for the course and `*RUN`s `CONE1`/`PINE1`.
- A course file (`xxxx1`, `xxxx2`, load &2000) is 9 holes x &300 at &2000-&3AFF plus a stub at &3B00 that `*SAVE`s
  them as `M.A`-`M.I` (then `M.J`-`M.R`), then `RUN DRIVER2` (`src/driver2.6502`) loads C.CD and spt and runs DRIVER.
- In the game (C.CD), a hole is loaded by OSFILE (block `L4050`) of the file named at `L2F07` (`"M.A"`, the letter
  at `L2F09`) to &4100. The B can reload a course with `"/ PINE1"` / `"/ CONE1"` (`L2F9D`, `L2FA5`). C.CB instead
  copies the hole from sideways RAM (&2EE8-&2EEA hold its address).
- Course names appear in `!BOOT`, in C.CD/C.CB (`L3D92`, `L3D9D`; the Master's in-game menu at `L3C0E`) and in the
  OSCLI strings above.

The plan, to be costed and agreed before building:
- First measure where the waiting goes on the original discs, on a B and a Master: booting to the front end, the
  course start (the B's 18 `*SAVE`s), and each hole's load before its drawing starts. The headless harness
  (`tools/beeb.mjs`) can time these the way `make views` times the drawing.
- One file per course: an index plus the 18 holes, each ZX02-packed alone (66,662 bytes for all six; priming each
  hole with the previous one gives 55,306, but needs a second 768-byte buffer). Load hole n by its offset
  (OSFIND/OSGBPB, or OSWORD &7F) and unpack to &4100 with the kit's `lib/zx02depack.6502`
  (`submodules/beeb-port-kit/lib`). No more `*SAVE`s, so no writable disc and no ~30 s start.
- Code packed too (~22.5K for all of it). Estimated total ~89K: fits the 40 track disc.
- RAM on the B is tight (game at &1100-&40D8, hole at &4100-&43FF, screen &4400-&7FFF; `guard`s enforce the first):
  the compressed hole's buffer and the depacker need a home. `beeb-ram-hunt` skill; the old loading code and the
  stale table at &1353 are candidates.
- Idea (Tom, not yet costed): use screen RAM for the depacker and its buffers. Measured on the original (Cone
  Links hole 1, Model B): when the hole loads (`L2F0B`), the view is black apart from a "PLEASE WAIT LOADING" box,
  and the panel shows its labels only; the drawing then covers the whole view. So the view is free scratch space at
  load time, though anything put there shows on screen until the drawing covers it. The view is 64 of the 80 bytes
  of each line (256 pixels) by 24 character rows: 12K, as 24 runs of 512 bytes (`&4400 + 640 * row`) with the
  panel's 128 bytes between them (3K in all). Ways to use it:
  - Holes packed one at a time: the packed hole (~617 bytes on average) and even the depacker itself (loaded from
    disc with the hole, so it costs no RAM that lasts) in the view, unpacking to &4100. More than 512 bytes
    contiguous means running over a panel gap (redraw the panel afterwards) or a depacker that skips the gaps.
  - Priming each hole with the one before (11K less on disc): copy the old hole from &4100 into the view in front of
    the output. Holes always load in order (`L2F09` counts up), but hole 1 (and 10?) would have no previous hole.
  - Whole courses (the best ratio) need 13.5K of output: more than the view, but the whole screen (15K, contiguous)
    holds it with in-place unpacking, at the cost of redrawing the panel and loading the whole packed course for
    each hole. ZX02 can stop once hole n is out.
  - Hiding the noise (Tom): set all four colours to black while loading and unpacking (losing the loading box is
    acceptable), then put back what was there. Store with the hole a packed copy of the screen as it was over the
    region the load used (black view, panel labels, the loading box), unpack it over that region, and restore the
    palette. It should pack to very little. The screen at load time is probably the same for every hole of a course
    (only the course name in the panel differs), so one copy per course file might do. Don't hard-code the palette:
    restore what was set. Overlaps to work through: the depacker and the restore data can't be in the region they
    restore while it runs. So either the depacker lives outside that region (in permanent RAM, or in screen bytes left
    unrestored, a few bytes of junk until the drawing covers them), or the restore writes over the depacker last.
  - The Master can stage through screen RAM at course start to unpack into sideways RAM. If the renderer later
    draws into shadow RAM, check which RAM the screen addresses then mean.
- A six-course menu: in the BASIC (Baron can hold BASIC as text: `BASIC`...`ENDBASIC`) for the B, and the game's
  own menu for the Master. On the Master, sideways RAM could hold more than two courses (all six packed whole are
  51,142 bytes) or unpack the chosen one into banks 4/5 as now.
- The disc: currently `tools/mkdisc.sh` (ssd_create.py) from the original's files. The new disc needs its own
  layout; Baron's `-o` could write it if C.CB can join the same run.

### B. Renderer (branch `renderer`, merged, paused)

How it works (C.CD labels; C.CB's are the same names at other addresses):
- The game hooks VDUV (set at `L1C15` to `L1A9F`) and handles its own PLOT codes: &F5 clears the span tables
  (`L1A8F`: &0E00 min x, &0F00 max x, 256 entries each), walks the triangle's three edges into them (`L1C50`,
  a pixel per step via `L1C20`), then fills rows &20-&FF (`L1B68`) a pixel at a time with read-modify-write, a 2x4
  dither (`ORA L1C15,X`, a table patched at `L1A81`) and masks at &3FF4. &FD is edges only; &F6/&F7 go to `L34ED`.
- Screen: MODE 1, CRTC R6=24 and start &4400 (24 character rows, &4400-&7FFF); fill row &20 is the top of the view.
- Hole 1: 882 filled triangles, median 6 rows tall, 119,422 pixels; ~20,400 OSWRCH calls. Two MOS wastes, both
  fixed: `L1990`'s lines running ~16,000 units off screen, and the panel text printer clearing each character's cell
  with a VDU 5 solid block (~26,000 cycles each; 82 characters on hole 1, more after a shot).
- The span tables are shared: `L12E9` (every shot, via `L12AB`) uses them as scratch for flipping sprites, the
  Model B's DFS reads its catalogue into &0E00-&0FFF when the hole loads, and `L1C20` given a point off the tables
  stores into the max table at a stale row (0 or 1 at the start of an edge; the new edge walker no longer does).
  Anything that clears or scans less than the whole table has to allow for these: the dirty range does, and
  `SPAN_CHECK=1` checks it.
- Done so far: the dirty range, the fill from the first dirty row with whole bytes in the middle, edges a row at a
  time, the panel blocks (above). Where hole 1's 10.08 s goes now (`make profile`): MOS 2.9 s (the triangles' VDU 25
  sequences through OSWRCH, from `L1F08`, `L1E14`, `L19D2`, `L1EC5`, `L19F0`: ~1.6 s; the panel printer's VDU 26/24/29
  for every character, `L064F`, `L0699`, `L070B`: ~0.7 s), the fill ~2.6 s, the edges and their setup ~3 s, IRQ
  0.3 s. Next candidates: call the renderer directly rather than through the MOS's VDU queue (the MOS's graphics
  state, cursor and previous points, must end up the same); a faster edge setup; the fill's single pixels at the ends
  of spans. Master extras: draw into shadow RAM and flip.
- Room: C.CD is nearly full (&4100 is the hole). Found so far: the start-up code after &4100; &03A1-&03DF (the
  cassette filing system's workspace; the game uses it up to &03A0); &0880-&08BF (the printer buffer, now DRIVER's);
  zero page &9D-&9F (&9D-&9E hold the dirty range). Code in low memory has to be copied there at start-up by both
  C.CD and C.CB, at the same address if DRIVER uses it. Measured in play (all views): the stack never goes below
  &01AF on a B, &01BB on a Master. Workspace in the file that could move: `L1353` (72 bytes, a score per player and
  hole), `L4057` (130 bytes, a copy of `L346B` kept for the whole hole). With sideways RAM allowed for speed-ups on the B,
  bigger code or tables (unrolled fills, multiply or reciprocal tables for the edge setup) can go in a bank, with the
  plain 32K B keeping the present code.
- Checking: `make views` covers start-up, every tee, and four shots a hole (the view where the ball lands, greens,
  the sprite flipping each shot, holing out and moving to the next hole); `make rounds`, since, match play, four players
  and whole rounds to their ends. The beeb-port-kit's Stryker's Run approach
  (`PORTING.md` §2.1c): keep the original renderer under a flag as the oracle; seed the random numbers (done in
  `views.mjs`: the game's seed is &68-&6B) so two builds play the same game; compare by game-loop pass, not frame
  (done: keys go in at the game's key polls). Measure
  with `make profile` before and after each change.

### Before either: things worth doing early

- Extend the relocation test beyond hole 1 (shots, holing out, later holes, match play): code not yet run may still
  hold a literal address. It only moves C.CD: DRIVER held literal addresses of its own strings (found when DRIVER's
  code changed size; labelled now), so check DRIVER too. The kit's whole-page shift and lockstep comparison (`template/tools/lockstep.mjs`,
  `tracediff.mjs`) is stronger than the screen comparison.
- Give labels real names as routines are understood (labels are `Lxxxx` after their C.CD address).

## Setting up on another computer

- Clone, then `git submodule update --init --recursive` (Baron has its own submodule), then `npm ci`.
- Needs: Python 3, Node, CMake (and Ninja if available), a C compiler, GNU make 3.82+ for zx02 (on macOS `gmake`
  from MacPorts or Homebrew; the Makefile calls it there). `make` builds Baron from the submodule and checks the
  reassembly; that passing means the setup is right.
- jsbeeb's tests (`make profile`, `make shift_test`, `make brk_check`) run headless through the local npm packages.
  `.mcp.json` runs the local jsbeeb-mcp for the jsbeeb MCP tools.
- The repository has a remote, `origin` (public on GitHub). Nothing is pushed unless Tom asks.
- Everything runs on the machine the repository is on, with nothing but the above: no target, script or tool may depend
  on another machine.
- `make views` and `make rounds` run one emulator per CPU and are the long jobs: about 4 and 10 minutes on 16 cores. Run
  them in the background with a log in `build/work/`, and check the log for the summary at the end.
- The original game's side of them is in the repository (`recordings/`), so a new clone or worktree needs no long first
  run. A worktree does need its own submodules and `npm ci`: it shares neither.
