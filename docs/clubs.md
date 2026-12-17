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
| putter, on the green | - | 44 |
| putter, off the green | 58 | 103 (85-110) |

Using it:

- **Less power goes as far in proportion**: at 50% on the meter, half as far. (Measured at 24%: every club went 24% of
  its distance here, within a yard.)
- **From 80% to 99%** the game adds 0 to 3 to the meter at random; 100% gets nothing added.
- **Where the ball lands** changes the roll, not the carry: the green rolls as the fairway does; rough stops the ball in
  half the roll or less (a full 1 wood goes 211 yards in all, rather than 259).
- **The wind** (none at the two easiest levels), the lie the shot is played from (at all but the easiest level, rough
  and bunkers take some of the power, more for some clubs than others) and the trees are yours to judge.
- **On the green**, which to the game is anywhere within 25 yards of the cup (the green's radius), there's no club
  menu: the putter is the only club, and the ball rolls from the start, so it has no carry. The 44 yards are with no
  slope. The green's slope drifts the ball as the wind does elsewhere (the panel's dial shows it, and there's no wind
  on the green), and that's yours to judge. The putt goes in proportion to the power too: about 4.4 yards for each 10%
  on the meter, within a yard of that from 10% to 100%.
- **Off the green** the putter plays a low shot, carrying 58 yards, and then the ball rolls. But the roll is bumpy:
  at every step on the ground there's a 1 in 5 chance of a bump that turns the ball aside at random, throws it up
  and halves its speed. So how far it goes is down to luck. The 103 is the median of 200 shots at 100% from the
  fairway, and half of them stopped between 85 and 110 yards (least 42, most 140), typically 11 yards to one side
  (up to 29). One shot in five is bumped as it's struck and carries only about 36 yards. Less power goes roughly
  in proportion (medians of 66 yards at 64% and 45 at 41%).

The same table is on the maps' page (`make maps`, `build/maps/index.html`).

## How it was measured

In the original game, in jsbeeb, by `tools/club_distances.mjs` (which says how in full): the main disc on a Model B,
with a made-up hole put in place of Cone Links hole 1, its tee 500 yards from the cup and open fairway in between; the
wind held at 0; each club chosen, aimed straight at the cup and played at the 62nd turn of the power loop, where the
meter reaches 100%; the ball's position and height logged at every step of its flight. `SURFACE=9` puts rough where it
lands, `POWERS` other powers. How the game's code uses a club is in `docs/course_format.md` (the clubs).

The putter on the green: `TEE=25 SURFACE=5 CLUBS=13`, the tee 25 yards from the cup, the farthest the game still
counts as on the green, with green all the way. The tool always takes the cup away (`L2897`, which drops the ball in
the cup or knocks it out, made to say it's never there), so a putt struck at the cup rolls on through it. The wind
held at 0 is the slope held at 0 too: on the green the same drift carries the slope. The putter off the green:
`CLUBS=13 TRIES=200`, each try with its own seed for the game's random numbers.
