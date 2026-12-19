# Holed Out's courses: the data format

Written 2026-12-14 from the reassembled source (`src/holedout.6502`, labels by their C.CD address) and the original
course files (`make orig` puts them in `build/orig/NAME/`). `tools/holemap.py` reads them this way and draws every
hole (`make maps`, in `build/maps`); `tools/hole_view.mjs` checks the reading against the original game in jsbeeb
(the last section says what was checked). Addresses are C.CD's unless C.CB's (`Mxxxx`) are given.

## Where the courses are

Six courses, two to a disc: Cone Links and Pine Isles (main disc), Glen Aigre and Eagle Park (Extra Courses Vol 1),
Dune Royal and Owlet Wood (Vol 2) (`src/courses.6502`). A course is 18 holes of &300 bytes each, and every hole is
used the same way: the game reads it at **&4100-&43FF**, whatever machine and however it got there.

- **On the original discs** each course is two files named for its first four letters, `CONE1` and `CONE2` and so
  on, both loading at &2000 and run at &3B00: holes 1-9 in the first and 10-18 in the second, &300 bytes each at
  &2000-&3AFF, then a stub at &3B00 (code and OSCLI strings: `ACCESS M.*`, `SAVE M.A 2000 +300 4100 4100` and so on).
- **The Model B** (C.CD): `RUN CONE1` runs the stub, which `*SAVE`s the nine holes as `M.A`-`M.I` (`CONE2` makes
  `M.J`-`M.R`), each loading and running at &4100. The game then loads one `M.x` file per hole with OSFILE
  (`L2F0B`, its block at `L4050`, the name at `L2F07`, the letter at `L2F09`: set to `A` at start-up by
  `startup_b`, one more each hole at `L1189`). The `M` files on a disc are whichever course was played last.
- **The Master** (C.CB): the front end `*SRLOAD`s `CONE1` at &8000 and `CONE2` at &9B00 into sideways RAM bank 4,
  and the other course's files the same into bank 5 (`src/boot.6502`, lines 640-670). The second file overwrites
  the first's stub, so hole n is at &8000 + (n-1)*&300 in its bank. `L2F0B` copies three pages from the bank (`M2EE9`)
  and page (`L2F09`, C.CB &2EE8: &80 to start with, 3 more each hole at `L1189`; &B6 is past hole 18) to &4100.
- **The improved game** (`ORIGINAL = 0`, `src/layout.6502`): each course is `COURSE_SPLIT` files `H.CONE1`...,
  each its holes' same bytes (but for the two at &43F2, below) as one ZX02 stream followed by the code that unpacks it (`src/course.6502`, built by
  `tools/mkcourses.py`). `COURSE_HOLE` copies one hole to &4100 (C.CD, and C.CB with one bank of
  sideways RAM); with two, C.CB has `COURSE_BANK` copy all of a file's holes into the second, from which `L2F0B` copies a hole to &4100 as the original Master's did.

## A hole

All words are 16 bits, little-endian, signed. Offsets are from the start of the hole (&4100).

| Offset | Address | Bytes | What | Read by |
|---|---|---|---|---|
| 0 | &4100 | 1 | T, the number of trees (60-96; the game's tables hold 96, `L3127` to `L3307`) | `L1F37`, `L293E` |
| 1 | &4101 | 4T | the trees: x, z | `L1F3F`, `L2948` |
| 1+4T | | 1 | A, the number of areas (7-14) | `L182A` |
| 2+4T | | ... | the areas, one after another (below) | `L187A` |
| | to &43E7 | | not read: whatever was in memory when the hole was saved | |
| &2E8 | &43E8 | 2+2 | the tee: where the ball starts, x then z | `L0437`, `L0552` |
| &2EC | &43EC | 2 | limit: least z | `L3043` |
| &2EE | &43EE | 2 | limit: least x | `L3043` |
| &2F0 | &43F0 | 2 | limit: greatest x | `L3043` |
| &2F2 | &43F2 | 2 | &1EE0 in every hole; nothing in the original reads it that I found. In the improved game's course files, the number (0-17; 18 for the end of the round) of the hole after this one: a byte for a round of 18, then one for a round of 9 (`src/nine.6502`, put there by `tools/mkcourses.py`) | `next_hole` (improved) |
| &2F4 | &43F4 | 2+2 | the green's slope, x then z | `L1578` |
| &2F8 | &43F8 | 1 | the hole's number, 1-18 | `L0437` |
| &2F9 | &43F9 | 1 | par | `L0437`, `L125C`, `L2FAD` |
| &2FA | &43FA | 2 | the length in yards, BCD (&0399 is 399) | `L0437` |
| &2FC | &43FC | 4 | E8 03 7C FC in every hole; nothing reads it that I found | |

An area is:

| Offset | Bytes | What |
|---|---|---|
| 0 | 1 | its type (the table below) |
| 1 | 1 | n, its number of points less one (3-17) |
| 2 | 4(n+1) | n + 1 points, x then z: the apex, then n round the edge |

The areas end at &4100 + 2 + 4T + the areas' sizes, at most &43E8 (Glen Aigre 7 and Owlet Wood 17 end exactly
there). The bytes after them, up to &43E7, are never read: in Cone Links hole 1 they are tokenised BBC BASIC lines
(`DEF PROCcode`, `FOR T%=0 TO 2 STEP 2`, `P%=&2000`, `[OPT T%`), presumably of the program that assembled the stub.

## Coordinates and units

A hole is flat (no heights are stored), drawn on the ground plane with x across and z along the hole.

- **The cup is at the origin**, in the middle of the green; the tee is down the +z axis, at z = 1616 to 8064 and
  x within ±1440.
- **16 units to the yard.** The stated length is the tee's distance from the cup in units, divided by 16 and rounded
  down, in all 108 holes (Cone Links 1: tee (0, 6384), 6384 / 16 = 399 yards; Cone Links 2: tee (160, 4304),
  4307.0 / 16 = 269.2, length 269). The length is only printed (`L0437`): the game doesn't use it.
- **Facing the green from the tee**, +x is to the right and -z is away. Checked in jsbeeb: Cone Links 1's fairway
  bunker (x 160 to 672) is drawn right of the fairway, Dune Royal 3's bunker at x 64 to 640 right of the green, and
  Owlet Wood 15's water (x -1344 to -160) left of the fairway.
- Every coordinate is a multiple of 16 (a yard). Everything is within x -3200 to 3200 and z -9600 to 8800, but for
  one tree at (6304, 1024) on Owlet Wood 1, 394 yards right of the cup.

`L19FA` reads a point's four bytes into &40/&41 (x) and &43/&44 (z). `L2007` turns that into the view's coordinates
for the VDU 25 that follows: it rotates by the sines and cosines at &08-&0F about the eye (the ball, `&49`-`&4C`)
and projects it; I haven't traced it further. `L1A19` then keeps the point's screen y no higher than the horizon
(`&041A`), except in the view of the green.

## Trees

T trees, each just a position, all the same shape. At the start of each view `L1F37` projects every tree's foot,
and again with &180 added to `&46`/`&47` (the eye's height, as far as I can tell) for its top, keeping the results
in `L32A7`/`L3307` (screen x), `L3127`/`L3187` (the foot's y) and `L31E7`/`L3247` (the top's y). `L1F98` sorts them
by the foot's y so that the furthest are drawn first. `L1D66`, after the areas, draws each tree on screen as seven
layers of triangles whose size follows its projected height, in colour &8A (type 10's dither, with bit 7 enabling
the extra pixels at `L1C08`); trees the view doesn't show are skipped (`L1D6F`-`L1DB3`), and in the view of the
green there are none (`L1D66` returns when `&31` is negative).

A tree stops the ball (`L293E`-`L29AF`) when the ball's x and z are each within about 60 units of the tree's
(`CMP #&3C`), subject to the ball's height (`&18`/`&19`, not traced). The maps draw trees as that square.

## Areas

Each area is a solid shape on the ground in one of the game's dithered colours. **It is drawn as a fan of
triangles from its first point, the apex** (`L187A`-`L18ED`): with the points P0 (the apex), P1 ... Pn, the
triangles are (P0, P1, P2), (P0, P2, P3) ... (P0, Pn-1, Pn) and (P0, Pn, P1), each a `PLOT &F5` to the game's VDU
handler (`L1A9F`). (The first `PLOT &F5`, from P0 to P0 to P1, is empty.) Usually P0 is the middle of the shape,
but not always: the tee boxes, the paths and many other quadrilaterals use a corner as the apex, which comes to the
same shape, and the far area on the main disc's courses sometimes has an apex outside its rectangle, which widens
it. **Areas are drawn in order, each over those before.**

The type's low four bits choose the dither (`L1A65` copies 8 bytes from `L3FF8 + 8 * type` to `L1C15`: four
pixels of the even rows, then four of the odd; bit 7 turns on `L1C08`, which only the trees use). The colours are
the game's MODE 1 palette: 0 black, 1 red, 2 green, 3 cyan.

| Type | Dither (even row / odd row) | Looks like | What it is | Lie (`&BF`) | Areas in all six courses |
|---|---|---|---|---|---|
| 1 | 2121 / 1212 | olive | bunker | &0C IN BUNKER | 329 |
| 2 | 1313 / 3131 | grey | path | &14 ON PATH | 64 |
| 5 | 2222 / 2222 | bright green | the green | &10 ON GREEN | 108 |
| 6 | 0303 / 3030 | dark cyan | water | &12 (lost ball) | 108 |
| 7 | 2020 / 0202 | green | fairway; the tee box | &0A ON FAIRWAY | 280 |
| 9 | 0002 / 0200 | dark green | rough | &07 IN ROUGH | 244 |

Types 0, 3, 4 and 8 have dithers (3 solid cyan, 4 solid red) but no area uses them; 10 is the trees'.

**The lie comes from the screen, not the data.** After a shot, `L2865` uses the game's `PLOT &F7` to read the
colours of four pixels at the ball (into `&60`-`&63`) and adds up 2 to the power of each colour (`L2872`-`L288D`;
16 for a pixel off the screen), so the sums above are what a 2x2 block of each dither gives. `L2A3C` looks the sum
up in the known lies at `L3EE9` (&10, &0A, &07, &12, &0C, &18, &0D, &0B, &04, &0E, &14), and `L0552`-`L059A` print
ON TEE (the ball's z is the tee's), ON FAIRWAY, IN BUNKER, IN ROUGH, ON GREEN, ON PATH, or AWKWARD LIE for anything
else (where two areas meet, say). Where the ball comes down, a path doubles `&00` and a bunker halves `&00`/`&01`
and `&1A` (`L259D`-`L25B7`): presumably the bounce or roll, not traced.

Every hole follows the same plan:

- **Rough first.** Every hole has the main rough, an apex on the centre line and four corners, from z = -2880
  behind the green (x ±2880) to beyond the tee (x ±2560), and nearly every hole a patch of rough far beyond the
  green, z ≈ -6000 to -9600, usually with trees on it (up to 16): the wood seen beyond the green, small near the
  horizon. On the main disc's courses the far patch is the first area and the main rough the second; on the extra
  courses the main rough is first and the far patch usually (65 of 72 holes) second. Glen Aigre 10 has no far patch.
- **Then the tee box**: a small fairway quadrilateral (type 7) round the tee, 576 to 704 by 320 to 480 units: the
  third area in every hole but Glen Aigre 10 (the second).
- **Exactly one green**, a 12-sided figure of radius 400 (25 yards) with its apex on the cup (on the extra courses
  the diagonal points are a little in: 384 and 336 rather than 400 and 352). Its slope is the hole's, at &43F4.
- **Exactly one water** area (type 6). `L1963` remembers where the first one is (`water_at`: `&9A`/`&9B` in the original, `&2E`/`&2F` improved). When a shot is
  played, `L30A6` draws that area's outline in the current view into the span tables (`PLOT &FD`), and where the
  ball comes down `L3083` checks the landing point against them; inside, the ball is lost (`L27AB`: back to where
  it was played from, `&041E`, a stroke added, `L121F`, and a sound, `L2A20`).
- Fairways, paths, bunkers and more rough in any order, as the designer layered them.

In the view of the green (`&31` = &FF, set at `L2256` when the ball is within 400 units, 25 yards, of the cup: the
green's radius. `L218B` takes the square root of x² + z², and `L2231`-`L2255` find &96-&97 less it, which is &2600 or
more for 400 or less: &96-&97 are &2790 (10128), which the front end sets (the original's `!&96=10128`) and nothing in the game writes; the improved game has them at `view_v`, &3C, set by `menu_first`. Measured in jsbeeb with
`tools/club_distances.mjs`: on at 25 yards, off at 27), `L184C`-`L1878` skip the areas before the first bunker or
green, `L2391` takes the lie as green, and no trees are drawn.

## The other fields

- **The tee** (&43E8, &43EA): `L0437` copies it to the ball's position (`&49`-`&4C`) at the start of the hole.
  `L0552` says ON TEE whenever the ball's z equals the tee's.
- **The limits** (&43EC-&43F1, -1800, -1800 and 1800 on the main disc, -1799, -1799 and 1799 on the extra
  courses: 112 yards behind the cup, either side of the centre line). Used only when the ball lands off the screen
  (`L3083`: the landing point's projection has a non-zero high byte): `L3043` passes it if it is within them (z
  isn't tested when it is positive, so the tee's end has no limit); outside them, it passes it only if the lie last
  read is one `L2A3C` knows and isn't water (&12); otherwise the ball is lost as in water.
- **The slope** (&43F4, &43F6): two words, x then z, -7 to 7 (in all 108 holes the slope is 4.1 to 9.2 long, never 0).
  In the view of the green `L1578` uses them as the drift on the ball (`L153B`, `L153D`), in place of the wind's
  (`L153F`, `L1541`, random at each shot, `L1547`) elsewhere. `L263B` adds the drift into &2A-&2D (x, z) in steps. The
  panel's dial (`L2DAC`) adds it up the same way from nothing (11 steps for the wind, 21 for the slope), projects it
  into the view (`L2EEB`, `L2EDA`, through `L2007`) and draws a line from that point to the dial's centre (`L19D2`,
  `L1978`), with a mark (character &3A) at the centre: a needle from the centre in the drift's direction, as the view
  sees it. Checked in jsbeeb (Cone Links 1 from its tee, which looks straight along -z, with L153B-L153E set at `L15A2`
  to +14 or -14 in x or z in turn): +x points right, -x left, +z (toward the tee) down, -z up. So on a map, tee at the
  bottom, the needle points along (x, z) as stored.
- **The number** (&43F8) and **length** (&43FA) are only printed in the panel (`L0437`). The game counts the holes
  itself (`L2F09`, C.CB `M2EEA`).
- **Par** (&43F9): printed by `L0437`, kept per hole in `L3B7F` (`L125C`) for the scores, and compared with the
  strokes (`L121F`) at the end of the hole for the message (`L2FAD`: albatross, eagle, birdie, par, bogey, over par).

## Pars and lengths

From the data (`tools/holemap.py` prints them):

| Course | Par | Yards |
|---|---|---|
| Cone Links | 74 | 6,094 |
| Pine Isles | 75 | 6,107 |
| Glen Aigre | 74 | 6,734 |
| Eagle Park | 74 | 6,522 |
| Dune Royal | 74 | 6,864 |
| Owlet Wood | 73 | 6,743 |

## The clubs

Not in the course files, but what a map is read with: how far each club goes. The menu (`L04BE`-`L04F4`) counts the
clubs 0-13 in `&20` (`L04F7` names them): the 1, 3 and 5 woods, the 1-9 irons, the wedge, the putter. Each has a value
in `L0621` (39, 36, 35, 34, 32, 31, 30, 28, 27, 26, 23, 20, 16; the putter &B0, its top bit set, and &28 on the green,
`L04B1`). `L2BDD` multiplies it by the shot's power for the ball's forward speed (`&1A`, and `&BA` from it), and the
upward speed (`&00`) is 39 times the power for every club (10 for the putter, `L2BFC`). In flight (`L2470`-`L261C`) the
upward speed falls by 1 a step; at the first bounce (`L255C`) it turns over at about a third (×&5A/256), and the lie the
ball lands on counts (`L259D`-`L25D1`): a path doubles the bounce, a bunker halves the speed and the bounce, and on the
ground rough takes 8 off the forward speed every step, besides the 1 every other step everywhere (`L2541`).

The distances, measured in the original game (`tools/club_distances.mjs`), are in `docs/clubs.md`, with how to use them;
the measurements showed the distance going with the meter's %, and the surface landed on changing only the roll. From
80% to 99% the game adds 0 to 3 to the meter at random (`L2B7D`-`L2B8D`); 100% gets nothing. The wind is random at each
shot (`L1547`), and none when `&82` is below 2 (`L1592`); `&82` is the level chosen in the front end less 1 (checked in
jsbeeb). The lie a shot is played from cuts the power, when `&82` isn't 0, in rough or a bunker, by `L2A4C`, by club
(`L2BA7`-`L2BD7`). The putter off the green (its top bit: the low upward speed) is a low shot with a long roll, and
the roll is bumpy: at each step on the ground (height below 2) there's a 1 in 5 chance (`L24A0`-`L24B5`) that
`L28FE`, the cup's knock-out, turns it aside (`&84`: at random, -9 to 8, if it's going straight, else twice as far
aside as it was), throws it up by a quarter of its speed and halves the speed. On the green the putter (&28, top bit
clear) is never bumped, and the shot starts with no upward speed (`L2458`): it only rolls. The aim (`&84`-`&86`, set
by Z and X, `L2AB0`-`L2AE5`) doesn't turn the shot: it's a sideways speed, a quarter of the aim's count
(`L2AF3`-`L2B01`), as the wind is, kept no faster than the forward speed (`L2470`-`L249B`), so it fades as the ball
slows. Measured in jsbeeb: a full putt aimed 31 steps left moved 7 units sideways a step, its progress toward the cup
the same as aimed straight.

## The maps

The maps are for the player, like a real course's map: advance warning of the general shape of each hole and the
distances involved. So each is framed on the part that matters, with ground right up to its edges, and `--far` is there
for the whole of the data.

`make maps` runs `tools/holemap.py build/orig build/maps`: `build/maps/NAME/NN.svg` and `.png` for every hole,
`build/maps/NAME.json` (each hole as read, every field above), `build/maps/legend.svg` (the key, the same for every map)
and `build/maps/index.html` (all of them on a page at half size, all to the same scale, so the cups line up across a row
and the holes' lengths compare at a glance; each course's under its par, length and the key). A map is the hole from
above in the game's units, the tee at the bottom and the cup at the top, +x to the right as seen from the tee; the areas
are filled with the same triangles in the same order as the game fills them, each in its dither's mean colour; trees are
the square that stops the ball; the rings are 50 yards apart from the cup, labelled where they cross the line to the tee
(which is labelled with the hole's length).

**The frame**: the left, right and top edges are the limits (112 yards either side of the centre line and behind the
cup), and the bottom edge is 10 yards below the tee box, the smallest area the tee is in (a fairway quadrilateral in
every hole), so all of the tee box shows. Cone Links 14's tee box crosses the left limit by a yard and a half, and that
map is that much wider. The limits aren't drawn. In every hole all of the frame is on land (no PNG has a background
pixel). Everything outside is cut off: the far rough beyond the green, the main rough's outer parts and the trees on
them, the odd stray tree. `holemap.py --far` frames everything in the data instead.

**The slope** is an arrow from the cup, as the panel's dial is a needle from its centre, pointing along (x, z) as the
dial would from the tee. It is 120 units long and 28 more a step of slope, the same on every map (15 to 24 yards for
slopes 4.1 to 9.2, inside the green's 25-yard radius): a length in proportion to the slope alone would leave the
gentlest nearly all head. `legend.svg` calls it downhill: the drift pushes the ball that way, from the code; no putt was
played to see it.

The PNGs are 2 pixels a yard (450 to 453 wide) and have no text; the SVGs have the course, hole, par and length above
the map, and each area has a tooltip with its number and type.

## What was checked, and how

- **Every hole parses the same way** (`tools/holemap.py` asserts it): all 108 holes' areas end at or before &43E8,
  each hole's number field is its place in the course, and each has one green and one water. The tree and area
  counts read this way are the ones the game reads (next).
- **Against the original game in jsbeeb** (`node tools/hole_view.mjs build/orig COURSE HOLE OUT`): it plays the
  main disc on a Model B to Cone Links hole 1 (`tools/beeb.mjs`, `startHole1`), and as C.CD's hole load returns
  (&2F1B, just after `L2F0B`'s OSFILE) puts the hole wanted at &4100, so the original code sets up and draws that
  hole from its tee. It logs what the drawing reads (the tree count at `L1F37`, each area's type and count at
  `L187A`) and compares them with the reading above: the same, for Cone Links 1 and 6, Pine Isles 3, Glen Aigre
  14, Eagle Park 2, Dune Royal 3 and Owlet Wood 15 (about 35 s each). The panel still says Cone Links, as the
  course's name is C.CD's own; the hole number, par and length are the hole's. Each view's screenshot (`OUT.png`)
  was then compared by eye with the hole's map, from the map's tee towards its cup:
  - Cone Links 1: the fairway bunker on the right, two paths crossing (one from the left, rising to the right),
    the round green with its flag, the far wood behind it.
  - Cone Links 6 (tee at x 960, a dogleg left): the water ahead in the middle, the path along the right, the fairway
    turning left behind trees.
  - Pine Isles 3 (101 yards): water just short of the green, bunkers round it.
  - Glen Aigre 14 (tee at x -1072): a path, then a band of water across the line, then the green between bunkers.
  - Eagle Park 2: water and a path across in front, a bunker either side of the green's front.
  - Dune Royal 3: the path forking from the tee, a bunker right of the green and one in front.
  - Owlet Wood 15: the path across, the water left of the fairway short of the green, the bunker on the left of
    the fairway.

  The colours agree too (the game's MODE 1 palette read from the screenshots: black, red, green, cyan; each area's
  dither as in the table).
- Not checked against the game: which way the slope moves a putt (the dial's direction was checked); the limits' effect
  (no shot was played off the screen); the trees' drawn size (the maps show only the square that stops the ball); the
  monochrome option's colours.

## Still unknown

- **&43F2** (&1EE0, 7904, in every hole) and **&43FC-&43FF** (E8 03 7C FC, which as words are 1000 and -900, in
  every hole): no code reads them that I found (only `L0437`'s, `L0552`'s, `L1578`'s, `L125C`'s, `L2FAD`'s and
  `L3043`'s fixed addresses, and the pointer walks from &4100, touch the hole). Perhaps the designer's tools'
  values, or ones the game once used.
- **`L2007`'s projection** in detail, and so exactly where a point lands on the screen.
- **The tree's ball test** in height (`&18`/`&19` at `L29A3`-`L29AD`) and the exact edges of its square (the EOR
  makes it 60 one way and 61 the other).
- Whether the designers meant anything by areas' order beyond layering.
