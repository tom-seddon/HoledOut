# Plan: where the work stands, and what's next

Written 2026-12-13 for a new session to pick up from. Read `CLAUDE.md` first for the
layout, build and rules, and `docs/analysis.md` for the findings and measurements; this file is the state and the
next steps, and should be kept current (cut what's done, add what's decided).

**Where things stand (2026-12-19):** `main` has everything, up to the faster score card (`score-card`), the start in one go (`one-start`), the
ball no longer blinking at the top of a drive (`ball-blink`), its flight at 20 ms a step (`flight-20ms`) and its speed the player's choice (`ball-speed`), all of which Tom has tried and likes;
and since, the version shown at start-up with the INKEY fix (`version-number`) and the game played from an Econet file server with sideways RAM
(`econet`), merged as 98144c9 (2026-12-18), their branches deleted; and rounds of 9 holes (`nine-holes`), merged as 6a1d0ef (2026-12-19). There are three ways it runs: the 32K B (C.CD), **1-bank** (one bank of sideways RAM: the fast renderer in it, each
hole off the disc) and **2-bank** (the course in the second bank too), the last two the same files. Nothing is pushed unless Tom asks.

**The full check** last passed at 2d31be6 (2026-12-19, `nine-holes`, merged into `main` with only notes added since): 2,160 views (`SPAN_CHECK=1`) and 3,352 round screens the same, and the other checks besides,
`make menu_check` and `make nine_check` included (about 50 minutes in all, the recordings up to date; `make flight_times` is about four).
Views take about 7 minutes on 16 cores, rounds about 10 (before the network rounds, which add three jobs of about 70 s), while the recordings are up to date ("Retested", below). The original's side of it is in `recordings/` (`CLAUDE.md`, "Recordings"). To run it, with the tree committed, from the repository's root, in the background
(views and rounds before `make shift_test`, which needs the recordings up to date and doesn't make them again itself):

`mkdir -p build/work && (make && make disc && make views SPAN_CHECK=1 && make rounds && make shift_test && make bank_check && make menu_check && make brk_check && make triangle_check && make flight_times && for M in b swr1 swr2 master; do node tools/flight_check.mjs $M && node tools/pace.mjs new $M || exit 1; done && make nine_check) > build/work/full.log 2>&1; echo "EXIT $?" >> build/work/full.log`

Tom has played 1-bank and 2-bank on a real Master (2026-12-16): they look good, but for three things, put right since
("Fixes from play", below). Tom has played those too, and they look good, HOLE IN ONE's flash included: he got one
on his Master (2026-12-19), and its timing looks fine.

**9-hole rounds** (Tom, 2026-12-18; `nine-holes`, merged): built, checked, and Tom likes it; "9-hole rounds", below.

**Next:** the odds and ends from play are done (Tom, 2026-12-18: anything missed will show up again in play). Tom (2026-12-17) finds the speed fine as it is, so what's left is **for later**, none of it built:

- **The club menu's first wait**, 0.28 s a shot: `club_pace` need not run after the menu's first drawing ("For later", below).
- **The panel's bottom row**, 0.08 s a view, and the smaller pieces of the set-up and drawing ("For later", below).
- **The score card's text**, 0.51 s a player on a B with every hole filled in, 0.31 on a Master ("The score card", below).
- **The ball's flight smoother, not faster**: at the slower speeds, the same flight in more places, the ball drawn between steps too. The pace of play
  must be the same on every machine (Tom; only the drawing of the course may differ).
- **LOST BALL's and HOLE IN ONE's flash** takes 1.04-1.06 s on a 32K B and 0.90-0.94 with sideways RAM ("Fixes from play", below): the pace should be the same.

Loading is fine as it is (Tom: not bothersome, and players will expect it), so nothing more is planned there.

Also open, Tom's: the real version number in place of "Version: ?", and the README's Econet warning ("Econet", below, suggests the wording).

**Version number** (Tom, 2026-12-17; `version-number`, merged): the front end shows it at the bottom right with its first question, and it goes
once that's answered. It is `VERSION` in `src/boot.6502`, shown as "Version: " and it: "?" for now, an obvious placeholder (Tom, 2026-12-18), the details
to be settled when it is looked at again. Checked with `make`, `make views_short`, `make bank_check`
and `make brk_check`, and looked at on all four machines; retested with Econet ("Retested", below).

**"I'LL CALL YOU JOHN"** (`version-number` too): up for 2.55 s, `INKEY(255)`, not 3. About 1 in 20 of the original's `INKEY(300)`s on a B end after 0.44 s, a bug
in OS 1.20 and 2.00 (`src/boot.6502` says how) that MOS 3.20 and 5.10 don't have. Any other wait of 256 or more would have it too.

The ball's flight is 20 to 100 ms a step, as the player chooses ("The ball's speed, the player's choice", below).

**Econet** (Tom, 2026-12-17; `econet`, merged): the game loaded from a file server, with sideways RAM only: the 32K B has nowhere to put the
span tables (the docs to warn: the README's wording is suggested in "Econet", below, which has what it uses and the steps).

**Retested** (2026-12-18, `econet` at e03a658 and 5d2cfd3, jsbeeb 3.4.0): `make views SPAN_CHECK=1`, 2,160 views the same, and `make rounds` with the network
machines, 3,352 round screens the same (312 of them loaded from the file server); `recordings/` made again for jsbeeb 3.4.0, only their stamps changed.
Besides: `make check`, `triangle_check`, `brk_check` and `bank_check` on 3.4.0, and `shift_test` on the front end's fix (49e3711). Then `flight_times`
(every step within 20 ms, the longest 19.60 on a B), `flight_check` (1,122 steps the same) and `pace` (the flight 20.0 ms a step) on all four. Means, tee / after a shot: 32K B 8.82 / 10.62 s, 1-bank 3.24 / 7.02, 2-bank 1.98 / 7.00,
Master 1.99 / 7.01 (originals: B 25.75 / 28.07, Master 19.40 / 25.21). Views 7 minutes, rounds 91 (recording the originals again) on 16 cores.

**Reading the rest:** the sections below are a record, oldest first, each true when it was written. Times, free bytes and disc
sectors in an earlier section are often overtaken by a later one: the latest free bytes and sectors are in
"9-hole rounds" (C.CD 58 bytes, C.CB's main code 16: tight), the bank's in "Econet", the times in "Retested" and the ledger. `bsw`, in the older ones, was a B with eight banks of sideways RAM.

## 9-hole rounds (branch `nine-holes`, merged into `main`)

Tom's idea (2026-12-18): a shorter round on each of the six courses, nine of its holes, mostly the par 3s, in their numerical order.

- **The holes** are a list in `src/nine.6502`, a first pass that Tom thinks sensible: every par 3 and the shortest par 4s. Pars 31 to 33, 2,176 to 2,679 yards.
  To change them, edit the list and `make disc`; `make nine_check` follows it.
- **The front end** asks HOW MANY HOLES, 18 OR 9 ? after the course, by the first digit (line 192), and the options box says 9 HOLES AT in place of PLAYING AT.
  The answer (0 or 1) goes in &84, which R% copies to &64 (`nine_holes`), free until now. It holds for later rounds too, as the other options do.
- **The order** is in the holes: each has the number of the one after it, for 18 and for 9, in two bytes the original never reads (&43F2, `HOLE_NEXT`), put there by
  `tools/mkcourses.py`. The game reads one or the other after each load (`next_hole`), and 18 is the menu. The course menu writes which into the code, with
  the score card's numbers (below), and has the 9's first holes. So the table costs no memory in play, and 13 to 18 bytes a course file but no sectors.
- **The score card** has the 9 in three rows of three, in the first three columns, the rest blank (Tom's choice from pictures of three ways): the card's loop with 3 and 9 for 6 and 18. The scores
  and pars are kept by the holes played, not the hole's number. The panel says the hole's own number, as the maps do.
- Room, before the menu stayed in memory (below): C.CD 58 bytes free (3 less), C.CB's main code 23 (4 less), the menus 394 and 463 bytes of 768; the disc 33 sectors (2 less: `!BOOT`'s and C.CB's).
- Checked with `make nine_check` (2026-12-18), on all four machines: one player, 41 views each the same as the original's of those holes; two players (match) and four,
  111 and 199 screens the same on every machine, the score cards too; the next round, of 9 too, on the other three courses.
- The harness answers 18 (`HOLES_18`), so `recordings/` had to be made again: only their stamps changed.
- The full check passed on 0a35aa0, and on 2d31be6 with the menu in memory (below), the drawing times as before ("Retested", above), the flight 20.0 ms a step on all four machines, its longest step's work 19.62 ms on a B.
- Tom has tried it on a Master 128 and likes it (2026-12-18). He noticed the disc spin up between the last score card and the course menu: that was the menu (`H.MENUS`)
  loading over the hole, as on every machine.
- **The menu stays in memory on a 2-bank machine** (Tom, 2026-12-19): `menu_first`, which runs once, copies the menu to the course's bank after the 18 holes (&B600-&B8FF), and
  `L2F0B` copies it back as it does a hole, so nothing loads until another course is chosen. The menu is up 0.23 s after the scores' key, not some 2 s (a B with one bank; jsbeeb).
  The 32K B and 1-bank load it as before. C.CB's main code has 16 bytes free (7 less), the menu 507 of 768; the disc the same. `make menu_check` is its check.
  Tom has played a round of 9 on Cone Links with it on his Master (2026-12-19): it looks good.

## Econet (branch `econet`, merged into `main`)

What the network ROM uses, logged in jsbeeb with its emulated Level 3 file server (`econet: true`): start-up, logon, `*CAT`, `*SAVE`, `*LOAD`, `BGET`, `*INFO`.
Not tried: a B+ (jsbeeb has none), traffic from other stations, real hardware.

| | Model B (NFS 3.60) | Master (ANFS 4.25) | the game there |
|---|---|---|---|
| Zero page | &97-&9F | &97-&9F | &90-&93, &95 (not Econet's in use) |
| NMI | &A0-&A7, &0D00-&0D67 | &A0-&A7, &0D00-&0D72 | none now |
| Shared workspace | &0E00-&0FFF | &0B00-&0CFF | none in C.CB now (C.CD: the span tables, &0E00-&0FFF; spt's end and the players, &0B00-&0BFF) |
| Private workspace | &1000-&11FF (&1900-&1AFF with a DFS) | HAZEL | the code, from &1100 |

- &90-&96 are Econet's by allocation, but no Acorn ROM uses them, so the game's &90-&93 and &95 can stay. The acornaeology disassemblies of all 14 versions
  (https://acornaeology.uk/acorn-nfs/: NFS 3.34-3.65, ANFS 4.08-4.26) name only &97-&9F (&9A-&9F before 3.60; not &99 in 4.08), with no indexed access that reaches lower, and the
  bytes of NFS 3.60 and ANFS 4.25 agree. &99 is NFS 3.60's printer flags, which the logged operations never touched.
- On a B, loads and saves need &0D00-&0D67 and parts of &0E00-&0E36 kept between calls; &0F00 is mostly a buffer. They never touched the private pages
  after start-up (changing filing system does).
- **Done: the unpackers' zero page is &B0-&B7** (Tom's idea), not &A0-&A7, which Econet's NMI code may use at any time. &B0-&BF is filing system scratch: any
  call may overwrite it, as may OSWRCH or OSRDCH with a `*SPOOL` or `*EXEC` file open, so nothing is kept there across one. Tried the other way about, rubbish in it before every
  call: DFS 1.20, the 1770 DFS, the Master's DFS, NFS and ANFS all still saved, loaded and read right.
- **Done: the game's &96-&9F moved below &90**, in both builds (`holedout.6502`'s first lines): V, the constant 10128 (`view_v`), &96-&99 to &3C-&3F, set by
  `menu_first` (BASIC uses &3C-&3F, so not by the front end); the water's place (`water_at`, `water_seen`), &9A-&9C to &2E-&2F and &1F; the span tables'
  dirty range &9D-&9E to &4D-&4E; the course (`menu_course`) &9F to &83, which the front end sets (R% leaves &70 up as they are). No operand named these and nine
  rounds' first four holes never touched them, on any machine. Still free below &90: &03, &64. The original's names are the same, at the old places.
- The start-up's `guard` was &5300, but the panel's strip in row 4 (&5280-&52FF) is drawn over it: it's `START_STRIP` now. C.CB's start-up had 6 bytes to spare.
- **Done: C.CB uses neither &0E00-&0FFF nor &0B00-&0BFF.** The span tables (`SPAN_MIN`, `SPAN_MAX`; &0E00 and &0F00 in C.CD) are at &9600-&97FF in the bank,
  `BANK_SPAN`, below the runs of code `bank_init` makes: `C.SW2` is 33 pages now, not 35, so the runs and the code are 2 pages higher. The main code's
  uses (the sprite flipping, `L30A6`'s water check) read them there, as the bank is paged in whenever the main code runs. The players' details (`PLAYERS`)
  are at &95E0, copied by `menu_first` from where the front end leaves them (now `FRONT_PLAYERS`, below); the score card reaches them through a pointer it sets to &0BD8 (`L3621`, two immediates, now
  `PLAYERS - 8`), which only `make rounds` caught: its names stayed in the front end's order while the scores were sorted. spt's last 224 bytes, its two sprites at &0B00 and &0B80, are in C.CB's main code (`spt_b`, which
  `tools/mkcode.py` fills from spt), and the start-up copies only spt's first two pages. Room left: the bank 167 bytes above its code and 160 below the
  players (&9540-&95DF); C.CB's main code 27; its start-up 12.
- `tools/triangle_check.mjs` and `point_check.mjs` read `SPAN_MIN` and `view_v` from the symbols' assignments: `beeb.mjs`'s `symbols()` has only the labels,
  so `point_check` had been writing V nowhere (fixed: 5,000 points the same on b, swr2 and master, V random). `views.mjs`'s `SPAN_CHECK=1`
  read &0E00 and &0F00, so on C.CB it would have stopped at once: it reads `SPAN_MIN` now (c089de9; `beeb.mjs`'s `assigned()`), and passed on every view.
- **The front end's memory** (2026-12-17), logged from `!BOOT`'s start to the game's (&5080) on a B and a Master, by who wrote (BASIC, FFEE, R%, the MOS;
  the DFS's own work left out, as a network machine has NFS in its place):
  - Zero page: BASIC &00-&8F, and its pokes &95 (match play: &90-&96 are no ROM's) and &77, &80-&83, &88-&89, &8F; FFEE &79-&7F and the unpackers' &B0-&B7;
    R% clears &00-&6F. Nothing in &97-&A7.
  - Pages 3-8: the MOS's own (VDU, keyboard, sound, envelopes), R% at &780 and &0380-&039F, BASIC's workspace &0400-&07FF. None of it Econet's.
  - **Clashes, Master (ANFS's &0B00-&0CFF):** FFEE is &0900-&0B8D, so 142 bytes of it (most of the ZX02 depacker) are in &0B00; BASIC writes the players'
    details at &0BE0-&0BFF (8 a player), which C.CD reads there and C.CB's `menu_first` copies.
  - A B (NFS's &0E00-&0FFF): nothing. Its private pages (&1000-&11FF, or &1900-&1AFF with a DFS) are under the BASIC program, which `!BOOT` puts at
    &1100 (OSHWM), and later the game; NFS didn't read them after its start-up in the logged operations, so this is "to watch", as for the game.
  - **Fixed** (2026-12-17): FFEE is only the loading (`screen`, `unpack_file`, `load_bank`, `look_up`, the ZX02 depacker: &0900-&0A3F, guard &0B00; the
    entry points are `FFEE_*` in `layout.6502`). The text printer (`src/printer.6502`, the original's &0900-&0A4D, BASIC's `CALL Q%`) is in `!BOOT` after its
    BASIC, with `LOMEM` above it (lines 10 and 120: `CLEAR` puts LOMEM back to TOP). The players' details are in a `DIM`med `W%` while BASIC asks; line
    265, after its MODE 1, copies them to `FRONT_PLAYERS` (&7D80, the screen's last row), and `menu_first` copies them from there to `PLAYERS` in both
    builds, before anything else writes there (watched on b, swr1 and master). Logged again: nothing the front end runs (BASIC, FFEE, R%, the MOS)
    writes &97-&A7, &0B00-&0CFF, &0D00-&0D7F or &0E00-&0FFF on a B or a Master, the DFS's own work aside.
  - Not supported: a Master on Econet with no free sideways RAM bank, which gets C.CD (&0B00-&0BFF: the sprites and the players) (Tom, 2026-12-17).
- **Played from jsbeeb's emulated file server** (2026-12-17; jsbeeb 3.2.0's Level 3 server, FSEM2's, on a pristine SCSI disc each run). The disc's files
  `*SAVE`d onto it as SYST (`C.` and `H.` as directories), `*OPT 4,2`, and `*I AM SYST` again: NFS (DNFS 3.60 on a B, ANFS on a Master) runs `!BOOT`, which loads
  everything by OSFILE and OSCLI as from the disc, with nothing changed for it. Hole 1's view the same as the original's on b, swr1, swr2 and master; the
  recorded stroke round (Cone Links, `recordings/rounds/stroke-*`, its shots replayed) all 104 screens the same on swr1, swr2 and master, the course menu
  after it too (swr1 loads every hole over the network). The 32K B (C.CD) draws hole 1, then hangs loading hole 2: its span tables are NFS's &0E00-&0FFF.
  As planned, Econet is for sideways RAM (C.CB) only. Kept as a check (21a14af): `make rounds`' machines `swr1-net`, `swr2-net` and `master-net`
  (`tools/net.mjs` sets the server up and boots it; `beeb.mjs`'s `open()` takes `econet`), playing the rounds in `ROUND_NET` (default the stroke round).
- A 32K B on the network hangs at hole 2: the docs warn about it, the game doesn't check (Tom, 2026-12-17). For the README (Tom's), suggested: "Econet:
  the game runs from a file server on a Model B, B+ or Master with at least one bank of sideways RAM free. Without one (a 32K Model B) it will load,
  but hang when it loads the second hole: use a disc instead. A Master on Econet with every sideways RAM bank taken by ROM images isn't supported either."
- To watch: the code from &1100 is in a B's private pages (&1000-&11FF, or &1900-&1AFF with a DFS too). The logged loads didn't need them, but moving the code up a page
  would want 256 bytes of main RAM, and C.CB has 27 now.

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
- The span tables keep a dirty range (`span_dirty_min`/`_max`, &9D/&9E, &4D/&4E since `econet`): the clear clears only the rows written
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
  hole now loads in ~2.3 s rather than ~4.1 s), master 19.40 s -> 11.94 s. After a shot, unchanged by
  the loader: b 20.81 s, master 21.09 s.
- Room after this: C.CD 75 bytes free below &4100, C.CB 48. The loading code is in the game (below &4100), not the
  stack page; the loading borrows zero page &A0-&A7 (the NMI workspace; &B0-&B7 since `econet`) and the menu &9F (&83 since `econet`).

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
- Econet: the loading borrowed the NMI workspace (&A0-&A7) between filing system calls; since `econet` it's &B0-&B7 ("Econet", below).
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
  the tee: b 12.71 -> 11.82 s, master 12.00 -> 11.11; after a shot: b 20.80 -> 19.55,
  master 21.09 -> 20.13.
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
  which moves its renderer into sideways RAM.
- Checked: each change by `make check` and the first holes' views; the panel alone and the whole branch by the
  full check (check, disc, shift_test, views 1620 the same, rounds 2280 the same). Means over every view, from the tee:
  b 11.82 s (after `maths`) -> 10.72 (the panel) -> 9.22, master 11.11 -> 9.92 -> 8.69 (the original: b
  25.75, master 19.40); after a shot: b 19.55 -> 17.65 -> 15.73, master 20.13 -> 18.03 -> 16.15 (the original: b 28.07, master 25.21).
- RAM now (with the club menu's pace, below): C.CD 2 bytes free below &4100, DRIVER 1, the low section 0, page 1
  &019B-&019F (the hook is &0100-&019A, its `guard` &01A0), page 3 &03DC-&03DF. C.CB: see the next section. Pages 9-&0BDF hold the golfer's sprites (`SPT`), not free.

## Done on `speed` (merged into `main`; Tom, 2026-12-15): C.CB's renderer in sideways RAM, and faster than the B's

Tom: "the sideways RAM version should ideally end up faster than the unexpanded version". C.CB's renderer and its new speed-ups
go in a sideways RAM bank.

- `src/render.6502` is the renderer (`L1A8F` to the end of the edge walk), moved out of `holedout.6502`: C.CD and
  the original builds `INCLUDE` it in place, C.CB in the section `bank`.
- The start-up (C.CB) leaves the renderer's bank paged in for good. The MOS pages back &F4's bank after its calls. VDUV still
  points at `L1A9F` in main RAM, a stub that goes to `bank_vduv`.
- In the bank:
  - edges with x moving more than y and a major delta up to &7FFF, and edges with y moving more and a delta up to
    &80, a row at a time (`edge_fast`, `edge_fasty`); only deltas of &8000 or more step a pixel at a time (none in
    hole 1's tee view);
  - the trees' sort (`L1F96`) an insertion sort (`sort_trees`);
  - the divide (`L2259`) starts with the divisor and dividend lined up, skipping the steps that can only shift
    (`div_bank`; tested on 3000 cases against the original: the same, 2375 -> 1134 cycles on average).
- In C.CB's main code: `L19D2`, `L19F0` and `L19DC` hand their PLOTs to `plot_wrch` without the OSWRCH calls for
  VDU 25 and its first bytes; and OSWRCH goes first to `wrch_cb`, which drops the panel printer's VDU 26 and VDU 24
  when they would set what the last ones set, with nothing sent between (and a VDU 5 in VDU 5 mode).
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
- The full check (2026-12-15): every view and round screen the same. Means over every view (108 from the tee, 432
  after a shot), from the tee / after a shot: b 9.49 / 16.06 s (the original: 25.75 / 28.07).

## Done on `two-bank` (merged into `main`): two sideways RAM banks (Tom, 2026-12-15)

32K of sideways RAM (two banks) is common on a B, and a Master 128 always has it (banks 4-7; the original
C.CB used 4 and 5). There's no Master version as such (Tom): the Master runs 2-bank. The checks' machines are `b`, `swr1`
and `swr2`, a B with none, one and two banks, and `master`.

- **The banks.** Only one bank is paged in at &8000-&BFFF at a time, so code in one can't read tables
  in the other without paging. But the course's bank is used in two places only: `L2F0B`
  copies a hole from it to &4100, and the menu's `bank_file` loop has `COURSE_BANK` unpack a course into it. Both
  run from main RAM, and put back the bank that was paged in. So the other bank stays paged in through play, and all 16K of it
  is free for code and tables. They are two variables in C.CB, `course_bank` and `code_bank`.
- **The front end**: `FNsw` (`boot.6502`) finds up to two banks, from 15 down, and passes both in
  &8F (&6F by the time C.CB starts): the first, for the code, in the low four bits, the second, for the course, in the
  high (the first again if there's only one). A second bank counts only if changing its &BFFF leaves the first's as it
  was, as a B without a ROM board ignores the top two bits of the bank number and one RAM shows up in four banks.
  `make bank_check` tries it on nine machines, that B among them.
- **Testing**: the checks' machines are `tools/beeb.mjs`'s `MACHINES`, opened by name
  (`openMachine`): `b`, `swr1` (bank 7 only), `swr2` (banks 6 and 1: not next to each other, so nothing can depend on
  that) and `master`. `make views`, `make views_short` and `make rounds` run all four: 2160, 144 and 3040 screens. Changing
  `beeb.mjs`, `views.mjs`, `round.mjs` or jsbeeb puts the recordings out of date: `CLAUDE.md`, "Recordings".
- `tools/routine_check.mjs` compares a maths routine with the original's on random inputs.

## Done on `two-bank` (merged into `main`): speed-ups for every build, and for sideways RAM

Each checked by `make check`, `make views_short` and, where said, the state at every call of the renderer.

- The background behind the view (`L19B6`) is written by one loop rather than a subroutine call a byte: all builds.
- C.CB's points straight into place: after `L19D2` or `L19F0`, the point from `L19DC`, the polygons' kept points (`L1A3A`,
  `point_second`) and the trees (`L1E14` on) goes into &0310-&0313 and `point_done` works out the pixels and moves the
  cursor or calls the renderer, all of what `plot_wrch` did byte by byte. Checked on 5 holes each of two courses: at
  every call of `L1A9F` the MOS's points and the game's zero page are the old build's, and so are the VDU variables at
  the end.
- The short set's means, from the tee / after a shot: b 9.41 / 15.89 -> 9.14 / 15.83 s.
- C.CB's edges with both ends on the tables (x and y 0-255) in bytes (`edge_in`, in the bank): X the pixel and Y the
  row, a loop for each of the four ways (left or right, more pixels or more rows). The others go the old way
  (`edge_out`). Checked by `make triangle_check` (14,000 random triangles).

### The renderer's bank (`C.SW2`)

- The aim (Tom, 2026-12-15): each version should justify the RAM it needs by being noticeably faster than the one below.
- What C.CB uses in the bank is at fixed places at the bank's top (`layout.6502`: `BANK_VDUV` and the other JMPs, then the
  fill's variables); the start-up calls `BANK_INIT`. `C.SW2` is `render.6502` with `bank2.6502` for its fill, and tables at &8000 up
  that `bank_init` works out.
- The fill (`bank2.6502`): tables by pixel for a span's masks, columns and offsets, and by row for its address; the whole
  bytes by a run of stores entered so as to end at the last (nothing patched), one copy of the row code for even
  rows, one for odd and one with the outline. Checked by `make triangle_check`.
- The multiply (`mul_tables`): quarter squares, 4 x 512 bytes; 970 -> 523 cycles on `routine_check.mjs`'s inputs (the
  original 1576). That check leaves V out now: nothing in the game tests it.
- The edges that leave the tables (`edge2.6502`, `edge_clip`): where x moves more than y, a row's pixels are
  dx DIV dy or one more, so one division an edge and then the same short work a row, instead of a step a pixel; a loop each
  for the rows left of the tables, on them and right of them; rows below them stepped over, an edge wholly above or below
  left at once. Over 21 holes' tees (Cone, Eagle, Owlet): 0.53 -> 0.13 s a view of 4.35 (load not counted). On-screen edges are too
  short (6 rows, 16 pixels) for a division to pay: still 0.37 s a view.
- The divide (`bank2.6502`'s `div2`): nine in ten are 3 bytes by 2 with a quotient of 7-10 bits (587 a view, over the
  same 21 tees), so the quotient's high byte is counted off and its low byte is 8 unrolled steps; the rest go to `div_bank`'s
  way. 1,432 -> 488 cycles on the game's own numbers. Only the quotient and &0328 are the original's: the five callers
  use nothing else, and `routine_check.mjs` compares only those for it.
- The outlined fill: most of the fill's time (528 of 764 fills a view, over the same 21 tees). The outline is colour 3, so
  a row is one span, min to max + 1, its end bytes' outline pixels ORed into the colour: one write a byte, not two at each
  end. 282 -> 171 cycles a row, 0.55 -> 0.33 s a view. Same tables (`T_ORM` in place of `T_OA`), the runs packed closer.
- A point to the screen (`point2.6502`, `point`, L2007): 16-bit sums in place of six multiplies of 24 bits by 24
  and two divides of 32 by 32. The multiplies by the view's numbers (the direction's sine and cosine, at most 256, and the scale)
  have their tables' places set once a view; along an axis (two thirds of points from the tee) half the products aren't needed;
  a tree's top has its foot's x and z, so reuses their results (a third of points). Anything unusual goes to the game's own
  code. 5,217 -> 1,437 cycles, 0.70 -> 0.19 s a view (269 points). `tools/point_check.mjs` compares it with the original's.
- The two lines down the sides of the view (`L1990`, twice a view; every build, as it's in the main code): the view's first and last
  pixel columns, now written directly; only their colour and the cursor's moves go to the MOS. 95,000 -> 6,900 cycles a
  call on a B: 0.18 s a view less on the three Model Bs, 0.04 on the Master, whose MOS clips the lines.
- Trees (`tree2.6502`, `tree`, L1DBE's loop): two thirds of a view's triangles. A layer is symmetrical about its
  point with a level base, so its left edge gives each row's min and its right the max: both are stepped together by run
  lengths and each row filled as it comes, with no span tables, their compares or their clear, and no points through
  `point_done`. The trunk's two triangles are a rectangle. Partly off the tables, a layer goes the game's way. A random
  tree 43,000 -> 14,900 cycles (the original 233,000); hole views from the tee 2.75 -> 2.36 s. `tools/tree_check.mjs` compares
  random trees with the original's.
- The panel's characters (`put_char_fast`; with sideways RAM, in the main code): the cell written a byte at a
  time, not a masked pixel, and `L076A`'s digits copied, not defined as a character and read back. 142 characters a view,
  0.36 -> 0.17 s. DRIVER, which has the old drawing, is the same file for the 32K B and full, so C.CB's start-up patches it.
- `misc2.6502`: the view's background unrolled (0.086 -> 0.035 s a view), the trees sorted by a radix sort of 4 bits at a
  time (0.04-0.12 -> 0.02 s; `tools/sort_check.mjs`), and the panel's CLGs done here (0.09 -> 0.02 s).
- The distance's square root (`square_root`; with sideways RAM, in the main code): a bit at a time, 4,300 cycles, where the
  original's 24 rounds of division took 65,000 (40,000 with the faster divide), twice a view. A square less 1, where the
  original's rounds never settle, is left to them.
- The disc was full (396 sectors of files, the most `ssd_create.py` takes on 40 tracks), so C.CD and C.CB are packed now
  (`tools/mkcode.py`): 12,627 -> 8,107 and 12,281 -> 7,802 bytes, 361 sectors of files, 35 free then. The front end's R% has FFEE's
  `unpack_file` (&A51) load each where it ends at &4400, the game's screen, and unpack it in place to &1100, before spt
  replaces FFEE at &900. The unpacker's zero page is &A0-&A7 now, as the course files', since the game's own is set up by
  then. Start-up takes as long as before, within 0.25 s: half of it is the drive starting.
  The full check passed on fd473d0: 2,160 views and 3,040 round screens the same, the times as before (15 min).
- **Room then** (2026-12-17, after the ball's speed; there is less now: "9-hole rounds" and "Econet", above): C.CD 61 bytes, DRIVER 12, C.CB's main code 251. About 870 bytes of the bank: 679 before
  its JMPs in `C.SW2`'s 35 pages (`BANK_PAGES`), and 192 below its generated code. The start-up's section 134 (C.CB's; C.CD's 156). The disc 33 sectors (363 of 396 used, 20 files).
- The bank's file loads before the title picture now (Tom's idea): `!BOOT` calls FFEE's `load_bank` (&A54) once `FNsw` has
  found the banks. C.SW2 is packed, loads at &3000, where the picture
  then goes, with every colour black, and unpacks straight into the bank, so it can fill the bank. The start-up only
  pages the bank in and calls `BANK_INIT`, whose tables need C.CB's and `low`'s. The first question comes 0.4-0.6 s later,
  the course menu 0.45-0.85 s sooner after the last answer. Checked: the title
  screen the same as before on swr1, swr2 and master; SHIFT+BREAK while the bank loads and in play, and BREAK in play.
  The full check passed on 7638fad: 2,160 views and 3,040 round screens the same, the drawing times as before.
- The full check passed on aa3797a (these edges and the divide): 2,160 views and 3,040 round screens the same. Means, tee /
  after a shot: b 9.35 / 15.97 s, swr2 3.73 / 12.44, master 3.60 / 12.36.
- The full check passed on 3971b47 (every speed-up in the ledger): 2,160 views and 3,040 round screens the same, and
  `make shift_test`, `brk_check`, `bank_check`, `triangle_check` and the point, tree and sort checks right. Means, tee / after a
  shot: b 9.18 / 15.85 s, swr2 1.98 / 11.38, master 1.99 / 11.38.
- What each is worth, in bytes and time: the ledger below.
- Checked when 2-bank first ran: all nine of `make bank_check`'s machines, 3,000 triangles each on b, swr1 and swr2, 144 short views, and
  with the pace, `make shift_test` and `make brk_check` right. All 2,160 views are the same
  as the originals' (`make views`' set, on the build of a0d54d5). The whole rounds too: 3,040 screens
  the same (`make rounds`' set, the same build; 10 min with the originals kept).
- The full set's means, tee / after a shot (the original: b and swr2 25.75 / 28.07 s, master 19.40 / 25.21): b
  9.35 / 15.97, swr2 4.45 / 13.14, master 4.31 / 13.06.

### The ledger: what each speed-up takes and saves (2026-12-16)

Times are seconds a view from the tee, the mean of 21 (7 holes each of Cone,
Eagle and Owlet, the hole's load left out; a redraw after a shot is the same work), on a B with two banks: all on 1.90.
"Alone" is what it saves with every other one off, "left out" what leaving out just that one would cost.
Measured by pointing the bank's JMPs back at the old code (`tools/ledger.mjs`; but the fill's is gone, so its line can't be measured again). Bytes are the code's, in the bank unless it says main, then tables and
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

- The text, the square root and the side lines are in C.CB's main code (the side lines in the 32K B's too).
- With the points done, nothing in a view needs the general multiply and divide to be fast: 391 bytes that could go.
- Not in the table: `bank_init`, 308 bytes, which makes the tables and the runs of code, and is needed by any of them.

### For later: what's left in the set-up and drawing (Tom, 2026-12-16: noted, not to be done for now)

Tom has played 2-bank: "really good, and noticeably faster to redraw", the trees above all, and more than good enough for now.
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
- Room for any of it: see "9-hole rounds" and "Econet", above; the general multiply and divide could go for 391 bytes more.

After a shot the longest wait is the ball's flight, not the drawing, even at its faster pace: "The ball's flight", below.

### The ball's flight (2026-12-16, branch `flight`, merged; every build)

- A step of the flight (`L24B8`'s loop) is a fixed slice of the flight's time, whatever its pace, so a quicker step changes only how
  long it takes to watch: 100 ms in the original, 80 once the drawing was faster, 40 now (Tom: "a lot less
  floaty"). (The frames a step are the player's choice since: "The ball's speed", below.) A full drive is 100-144 steps: at 60 ms 2-3 s shorter than at 80, at 40 ms 4-6 s shorter.
  Putts and the roll are the same loop, so quicker too; the golfer's swing (`L2422`, 80 ms a pose) is left as it was.
- The ball used to blink: it was rubbed out, the shadow's place worked out (4 ms on a B), and only then both drawn, so the beam
  passed a high ball while it was gone, one frame a step; worse the shorter the step (at 40 ms, every other frame). Both places are
  worked out before the vsync now (`flight_ball`, &AB-&AE, holds the ball's). Frames of a drive (power 55 / 60 on the meter's turns) with
  the ball or its shadow missing:

  | | original | 80 ms, before | 80 ms | 60 ms | 40 ms |
  |---|---|---|---|---|---|
  | b | 21 / 23% | 11 / 15% | 2% / - | 2 / 5% | 2 / 6% |
  | swr2 | 21 / 23% | 1 / 9% | 1% / - | 1 / 9% | 1 / 12% |

- What blinking was left was a full drive at the very top of the view, some 7 steps on a B and 24 with sideways RAM (the tool counts 11-12 more that
  aren't: see its first lines). **Ended on 2026-12-17 (branch `ball-blink`, merged)** in every build; Tom has tried it and it looks good. Timed against the beam (lines of the view, 0 its top; the drive's
  highest ball is at line 14): a step makes six PLOTs, the ball rubbed out, the shadow rubbed out, what's under the shadow kept, under the ball kept, the shadow
  drawn, the ball drawn. Through OSWRCH each took 0.85-0.95 ms: the ball went at line -60 and was back at 18 on a B, 30-35 with C.CB. `L284A` now
  works out the pixels and calls `L34ED` directly (Tom's suggestion), about 0.6 ms, and all six end between lines -12 and 0.
- Tried first, and dropped: the ball's PLOTs all before the shadow's, at the old speed. The game reads what the redraw leaves: `L3083` tests the last
  point plotted for the water, and above the view what the ball is "on" (&BE) is left from the shadow's. `make views` found it (Pine Isles 13, Glen Aigre 15),
  where `tools/flight_check.mjs`, all on hole 1, didn't. So keep the order.
- There is no sound in the flight but a tree's, a splash's and the hole's, each sent once, so the pace doesn't touch it. (`L1659`, called
  each step, isn't a sound as these notes had it: it draws the golfer again.)
- The work of a step on a B ends 12.5 ms after the vsync at worst, then takes 11-16 ms before the next one waited for, so 40 ms fits
  on every machine, with 4-9 ms over in each frame. One step in 125-300 on a B takes a frame more, at any pace.
- `tools/flight_check.mjs`: 17 shots on hole 1, drives to putts that drop, against the original's: the screen after each of the 1,122 steps
  and where the ball stops the same, at 80, 60 and 40 ms on all four machines.
- The full check passed at 60 ms (f77f5ee) and at 40 (d0411b0): 2,160 views and 3,040 round screens the same, and `make shift_test`
  right. Means after a shot, at 80 / 60 / 40 ms: b 15.85 / 14.10 / 12.33 s, swr2 11.38 / 9.61 / 7.83, master
  11.38 / 9.61 / 7.84; from the tee as before.
- Bytes: C.CD's last 2 and 6 of code nothing reached (&296A), so C.CD had none free then ("9-hole rounds", above, has today's).

### The ball's flight at 20 ms (Tom, 2026-12-17; branch `flight-20ms`, merged; every build)

- A step waits for one vsync (`L2C51`'s); since then that is one of the player's choices (next section). The steps are the
  original's still, so a full drive takes 2-3 s, not 4-6; putts and the roll are twice as quick too.
- A step's work has to fit in a frame. Timed over 4 shots on all 108 holes (37,924 steps): with sideways RAM it did already, 17.6 ms at worst, but a B needed
  21-22 as a rule and up to 26. What was cut, the results the same:
  - The golfer, redrawn every step: `golfer_again` uses the tables `L1659` left, and goes a row at a time: 2.1 ms, not 7.2. Drawing them only when the
    ball or its shadow had touched them was tried and dropped: a straight drive is over them most of the way.
  - The shadow's place (C.CD): it differs from the ball's only in height, so `shadow_point`, the end of `L2007`, will do: some 3 ms less.
  - The divide (C.CD): 8 more steps at a byte's cost when the divisor is 256 or more: 0.25 ms each, three a step, and for the drawing too.
  - The trees, which are searched at every step the ball is over a tree's colour (up to 96 of them, twice): a quick look at a high byte first, 1.2 ms less or so.
- The longest step now: 19.6 ms on a B (100 of the 37,924 over 19, most on three holes with many trees), 16.0 with sideways RAM, and none took two
  frames. There's little to spare on a B, so run `make flight_times` (new) after changing anything the loop runs.
- `tools/flight_check.mjs`: the 1,122 steps' screens the same on all four machines, right-handed and left-handed (a copy of it), the ball or shadow missing from no
  frame. The maths, point and tree checks right.
- The full check passed: 2,160 views and 3,040 round screens the same.

### The ball's speed, the player's choice (Tom, 2026-12-17; branch `ball-speed`, from `flight-20ms`, merged; every build)

- Tom: 20 ms feels good, but may be a bit fast for some. So the front end asks HOW FAST SHOULD THE BALL MOVE ?, after the course and before the TV (Tom's
  place for it): 1 SLOWEST {ORIGINAL}, 100 ms a step (10 Hz; 99.8 measured, on a B and a Master), 2 SLOW, 80, 3 MEDIUM, 60, 4 FAST, 40, 5 FASTEST, 20 (50 Hz).
  The options box shows the choice. It was first a line in that box, changed there by its number; Tom preferred a question.
- `boot.6502` line 195 has it in D% and passes it in &82 (&62 after R%) to the start-up, which puts it in `flight_wait`. It holds until the disc is booted
  again. 7 bytes in each game's code. make's `FLIGHT_FRAMES` has gone.
- Four players' options box has no blank line under the question: at 11 rows it would reach the title picture and leave a line there.
- The harness answers 5 (`beeb.mjs`'s `BALL_SPEED`), so the recordings were made again.
- Checked: each speed on each of the four machines (`FRAMES=n node tools/pace.mjs new b`): 99.8, 79.9, 59.9, 39.9 and 20.0 ms; the flight's 1,122 screens the same as the
  original's at 1 and 5; the question and the options box for 1-4 players and match play, and after N.
- The full check passed on 8c5e045, the recordings made again for the harness's new answer (only their stamps changed): 2,160 views and 3,040 round
  screens the same, and the flight's steps all within 20 ms at speed 5, the longest 19.60 on a B.
- Room: C.CD 61 bytes, C.CB's main code 251, DRIVER 12.

### Loading, timed again (2026-12-16, merged)

`make load_times` had two faults, both the tool's: hole 1's load had begun before it looked for it, as the improved menu goes straight
on; and its idling loop, at &0100, overwrote `plot_wrch`. Seconds, in jsbeeb, the holes (1-3) each after 5 s with the drive stopped:

| | boot to first question | last answer to hole 1's first triangle | a hole's load | load to first triangle |
|---|---|---|---|---|
| original, B | 5.68 | 33.09 | 4.13-4.31 | 8.57-8.79 |
| original, Master | 32.86 | 3.25 | 0.01 | 2.82-3.15 |
| 32K B | 4.06 | 2.80 | 2.35-2.40 | 4.01-4.33 |
| 1-bank (`swr1`) | 5.05 | 1.43 | 2.11-2.16 | 2.48-2.52 |
| 2-bank (`swr2`) | 5.25 | 2.43 | 0.01 | 0.36-0.38 |
| 2-bank (`master`) | 5.63 | 2.29 | 0.01 | 0.36-0.38 |

### 1-bank (2026-12-16)

- With one bank of sideways RAM, it has the renderer, all of `C.SW2`, and each hole comes off the disc, as on a 32K B. The files are the
  same as for two banks: C.CB loads holes when its two banks are the same one (`L2F0B`, `load_hole`).
- `MAX_BANKS=1` uses one bank even where there are more, to try it on a Master.
- Beside 2-bank, in jsbeeb, seconds:

  | on a B | 1-bank | 2-bank |
  |---|---|---|
  | a hole's load, the drive stopped before (Cone / Owlet) | 2.33 / 2.57 | 0.01 |
  | from the load to the club menu (Cone / Owlet) | 4.32 / 4.48 | 2.00 / 1.93 |
  | after a shot, the flight with it (`make views`) | 7.85 | 7.83 |
  | last answer to hole 1's first triangle | 1.43 | 2.43 |

- So 2-bank's lead is the loads: ~2.4 s a hole, ~43 s a round, and no disc needed after the menu. A hole's load comes between holes,
  where players pause anyway.
- Checked whole (cd152e6): `make`, `shift_test`, `bank_check`, `triangle_check`, `make views` (2,160 the same) and `make rounds` (3,040), and on
  swr1 and swr2 `flight_check`, `point_check`, `tree_check`, `sort_check` and `routine_check`; and the same disc's views and rounds on a
  Master with `MAX_BANKS=1` (540 and 760: 2.93 s from the tee, 7.85 after a shot). Means from the tee / after a shot: b 9.19 / 12.33 s, swr1
  3.06 / 7.85, swr2 1.98 / 7.83, master 1.99 / 7.84.
- A course packed in the renderer's bank, so no loading with one bank either, won't fit: the holes' streams are 6.9-10K a course, and
  the bank has about 1K free.

### Fixes from play (2026-12-16, branch `play-fixes`, merged; every build)

Three things Tom saw on a real Master:

- **The course menu's `BREAK..CHANGE OPTIONS`** is gone: BREAK hasn't been intercepted for a while.
- **LOST BALL PLAY AGAIN flickered past.** The original prints it five times over, with a beep each, and nothing to wait for but the
  printing, so the faster text took a flash from 1.04 s (a B; a Master 0.77) to 0.22 s on a 32K B and 0.05 with sideways RAM.
  **HOLE IN ONE**, seven times, was the same. `flash_message` (C.CD and C.CB, at &114B for DRIVER) now does both, waiting 15 vsyncs with
  the box blank and 30 with the message: 1.04-1.06 s a flash on a 32K B, 0.90-0.94 with sideways RAM. Looked for others: the other messages
  at a hole's end have the original's 1.5 s wait, and the power meter (20 ms a turn) and the swing (80 ms a picture) wait for vsyncs and
  take what they did. `tools/pace.mjs` times the two messages now.
- **The pause before the player appears, on a green.** Between the two, `L30A6` draws the green's outline into the span tables (`PLOT
  &FD`), so that `L3083` can tell whether the ball is still on it. Near the hole the outline's points are up to 8,000 pixels off the
  screen, and edges of 256 rows or more were walked a pixel at a time, as the original does: up to 2.8 s, the worst of the 368 greens
  `views.mjs`'s shots reach in nine shots a hole (median 0.12 s). In `render.6502`'s `edge_out`, with the same tables left as the original's:
  - an edge wholly above or below the tables stops at once (the same with sideways RAM, where under 256 rows it did already);
  - one wholly to a side fills its rows with the min 0, or the max &FF;
  - one that starts far below comes 256 steps at a time, by a division, to within 256 rows (`edge_far`).

  From the view's last change to the player, on those greens: median 0.08 s, at most 0.22 on a Master; 0.12 and 0.34 on a 32K B.
- Room for it in C.CD: the outline's code, which the original has twice, shared (`outline_start`, `outline_point`, `outline_second`); a smaller
  edge set-up; `plot_code`, `colour_2`, `spaces_20` (in DRIVER); the hole-end messages' shared tail. C.CD 1 byte free, DRIVER 9.
- Checked: `make triangle_check` tries points up to 8,000 pixels off now, 8,000 triangles the same on each machine; the green's tables after
  270 views on three courses the same as the original's on a 32K B and 1-bank; the full check on 574e7db, with every tool
  above besides: 2,160 views (`SPAN_CHECK=1`) and 3,040 round screens the same. Means from the tee / after a shot: b 8.87 / 12.53 s, swr1 3.04 / 8.79, swr2 1.98 / 8.78, master 1.99 / 8.78.
  After a shot is up from 7.83 on swr2 only because 114 of the 432 shots lose the ball, and the message is 4.4 s longer; the other 318 are
  0.31 s faster on average (the far edges), none slower.

### The score card (2026-12-16, branch `score-card`, merged; every build)

Tom: the card after each hole takes ages. `L35FE` drew it all through the MOS, as in the original: four VDU 24s and CLGs one inside another
for the box and its borders, then 39 lines, from a table of 536 bytes. `card_box` (`holedout.6502`) writes it straight to the screen, a line at
a time, the borders and the grid with it: 0.08 s. The course menu's box is the same routine without the grid's lines.

Seconds in jsbeeb, all 18 holes filled in, one player / two:

| | 32K B (and with sideways RAM) | Master |
|---|---|---|
| original, and before | 2.06 / 2.57 | 1.36 / 1.67 |
| now | 0.59 / 1.11 | 0.40 / 0.72 |

- What's left is the players' text, 0.51 s each on a B (a Master 0.31), VDU 5 characters on rows of 10 pixels, off the character grid, so
  the panel's fast text doesn't do as it is. Plotting them directly would take most of that too.
- The table gone, C.CD has 273 bytes more free and C.CB the same.
- Checked: the card's screen and the VDU variables after it the same as before on every machine, one player and two; `make rounds` (3,040 screens, the
  card at every hole among them).

### The start, in one go (Tom, 2026-12-16; branch `one-start`, from `score-card`, merged; every build)

Tom: the start felt fragmented. Now every question comes first, the course too, over the title picture; then the box goes, the title staying while
the drive gets up to speed; then one blank screen for every load, until the first view starts to draw, its panel complete.

Seconds from Y at the options to the first triangle, in jsbeeb (the waits only: not the player's time at the old menu):

| | 32K B | 1-bank (`swr1`) | 2-bank (`swr2`) | Master |
|---|---|---|---|---|
| before | 11.8 | 10.3 | 11.3 | 9.6 |
| now | 6.4 | 4.7 | 5.8 | 6.0 |
| of that, blank | 4.6 | 3.0 | 4.1 | 4.1 |

- **One file for the game** (`tools/mkcode.py`; the layout is in `layout.6502`, START_PANEL on): C.CD or C.CB with the course menu, the status panel
  ready drawn, the panel's characters, spt and DRIVER, 18,854 bytes packed to 10,432 / 10,324, unpacked in place over the blank screen. Each
  separate file cost ~0.8 s, and BASIC's drawing of the panel 2.2.
- **The panel** is drawn when the disc is built (`tools/mkpanel.py`, from the original's BASIC lines), and is the original's byte for byte.
- **The start-up** (`holedout.6502`'s section start) runs in the screen, puts spt, DRIVER, the characters and the panel in their places, and goes
  into the menu's code just after the key (`menu_first`), the course being in &83 (&9F before `econet`).
- **The course question's box** is 9 rows, with a blank line below the courses (Tom); `PROCin` grows a box of an odd height at the bottom. The options' box has one blank line too, whatever the number of
  players (it had two for one or three), and so has the skill levels' (the original's two).
- **The course menu** comes only at later rounds, as before, so the players needn't be entered again.
- **The display** comes on at a round's first view as it starts to draw (`display_on`); a later hole off the disc (a 32K B, 1-bank) as before, once it has loaded.
- **DRIVER** is each build's own now, with its own addresses, so what it calls in the main code needn't be at the same place in both.
- Checked besides the full check: the screen and the memory at hole 1 against the build before, one player and four; N at the options, then other answers;
  CTRL+Q and another course; SHIFT+BREAK in the blank; DFS 0.9, DFS 1.2 and a 1770 DFS, with sideways RAM and without.
- `views.mjs` and `round.mjs` choose the course in the front end now, so the original's recordings were made again: only their stamps differ, not a screen or a shot.
- The full check: passed on d43b596: `make check`, 2,160 views and 3,040 round screens the same, and every other tool's check (shift, banks, triangles, points,
  trees, sort, routines, pace, flight, BRK). Means, tee / after a shot: 32K B 9.00 / 12.52 s, 1-bank 3.27 / 8.78, 2-bank 1.98 / 8.77, Master 1.99 / 8.77.
- Not tried on real hardware yet, where the drive's spin-up may differ from jsbeeb's.
- Considered, and not to be done (Tom, 2026-12-17: the loading is fine as it is): with two banks, keeping the packed game in the course's bank from
  before the title picture, to be unpacked after Y. It would move part of the wait to before the first question, for 1-1.5 s less blank (a guess).

## Done on `course-maps` (merged into `main`): the course data, and maps

- The course and hole data format, from the code that reads it: `docs/course_format.md` (where the courses are on
  each disc and in memory, a hole's trees, areas and fixed fields, the units: 16 to the yard, the cup at the origin;
  how areas become the view and the lie; what is still unknown).
- `make maps` (`tools/holemap.py`): every hole of all six courses drawn from above, SVG and PNG, in `build/maps`.
- `tools/hole_view.mjs`: the original game drawing any hole, its reading of the trees and areas compared with
  `docs/course_format.md`'s; the same, and the views matching the maps, for seven holes across the six courses.
- How far each club goes, at full power, no wind, on fairway: `docs/clubs.md`, measured in the original game by
  `tools/club_distances.mjs`; the table is on the maps' page too. The putter too: on the green (within 25 yards of
  the cup) with no slope, and off it, where its roll is bumped at random, so many tries (`TRIES`) give a spread.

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
  zero page &9D-&9F (since `econet` none: &96-&9F are Econet's, and the game's moved below &90). Code in low memory has to be copied there at start-up by both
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

- **Done** (2026-12-18): the relocation test plays whole rounds too (`SHIFT_ROUNDS`, default the stroke round, 4 min 46 s; with match play
  10 min): every screen of the recorded round, its shots replayed, on the shifted original on a B and a Master. Stroke 104 and match 236 screens
  the same on each. Proved: the score card's `LDA L395D,X` written as a bare number passes `make check` and hole 1's view, and the round
  finds it (the 18 holes' scores differ on both machines). Only the original game is shifted (C.CD and C.CB, so DRIVER), and that's enough: the
  improved game's code is labelled as written, and its layout already puts the shared code far from the original's addresses, so
  `make views` and `make rounds` would find a bare address there. The limit, for both, is what the views and rounds run. The kit's whole-page shift and lockstep comparison (`template/tools/lockstep.mjs`, `tracediff.mjs`)
  would be stronger than comparing screens.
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
- `make views` and `make rounds` run one emulator per CPU and are the long jobs: about 7 and 10 minutes on 16 cores, of the full check's 50. Run
  them in the background with a log in `build/work/`, and check the log for the summary at the end.
- The original game's side of them is in the repository (`recordings/`), so a new clone or worktree needs no long first
  run. A worktree does need its own submodules and `npm ci`: it shares neither.
