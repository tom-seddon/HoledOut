# Holed Out: how far each club goes

At full power (the meter at 100%), with no wind, on the fairway, in yards. Carry is to the first bounce, total to where
the ball stops.

| club | carry | total |
|---|---|---|
| 1 wood | 176 | 259 |
| 3 wood | 162 | 232 |
| 5 wood | 157 | 223 |
| 1 iron | 152 | 214 |
| 2 iron | 143 | 197 |
| 3 iron | 138 | 189 |
| 4 iron | 133 | 180 |
| 5 iron | 128 | 172 |
| 6 iron | 124 | 164 |
| 7 iron | 119 | 156 |
| 8 iron | 105 | 133 |
| 9 iron | 90 | 112 |
| wedge | 71 | 84 |

Using it:

- **Less power goes as far in proportion**: at 50% on the meter, half as far. (Measured at 24%: every club went 24% of
  its distance here, within a yard.)
- **From 80% to 99%** the game adds 0 to 3 to the meter at random; 100% gets nothing added.
- **Where the ball lands** changes the roll, not the carry: the green rolls as the fairway does; rough stops the ball in
  half the roll or less (a full 1 wood goes 211 yards in all, rather than 259).
- **The wind** (none at the two easiest levels), the lie the shot is played from (at all but the easiest level, rough
  and bunkers take some of the power, more for some clubs than others) and the trees are yours to judge.
- **The putter**, chosen off the green, is a low shot with a long roll, and isn't in the table.

The same table is on the maps' page (`make maps`, `build/maps/index.html`).

## How it was measured

In the original game, in jsbeeb, by `tools/club_distances.mjs` (which says how in full): the main disc on a Model B,
with a made-up hole put in place of Cone Links hole 1, its tee 500 yards from the cup and open fairway in between; the
wind held at 0; each club chosen, aimed straight at the cup and played at the 62nd turn of the power loop, where the
meter reaches 100%; the ball's position and height logged at every step of its flight. `SURFACE=9` puts rough where it
lands, `POWERS` other powers. How the game's code uses a club is in `docs/course_format.md` (the clubs).
