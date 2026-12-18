#!/bin/sh
# Relocation test: assemble src/holedout.6502 (the original game, ORIGINAL=1) with PAD bytes inserted before L1143
# (only reached by DRIVER's jump), so everything after it moves, then play hole 1 from that disc on a Model B and a
# Master and compare the finished view with the original disc's, byte for byte; then play each of SHIFT_ROUNDS (env, names
# in recordings/rounds/list on the main disc; default stroke) whole on both, the recorded round's shots replayed
# (round.mjs, PLAN), every screen compared with the recording (recordings.sh), the next round's first view too. An
# address left as a number in the source shows up as a difference (or a crash). The shifted game draws at the
# original's speed: a stroke round takes about 5 minutes, the machines at once.
# usage: shift_test.sh BUILD ORIGDIR ORIGDISC [PAD]
set -e
BUILD=$1; ORIG=$2; ORIGDISC=$3; PAD=${4:-16}
OUT=$BUILD/shift; T=$(cd "$(dirname "$0")" && pwd); TOP=$(cd "$T/.." && pwd)
rm -rf "$OUT"; mkdir -p "$OUT/b" "$OUT/master"
grep -c '^\.L1143$' "$TOP/src/holedout.6502" > /dev/null
cp "$TOP"/src/*.6502 "$OUT"/   # what holedout.6502 INCLUDEs, beside it
sed "s/^\.L1143\$/    SKIP $PAD   \\\\ shift test\\
.L1143/" "$TOP/src/holedout.6502" > "$OUT/holedout.6502"
BARON=${BARON:-$TOP/build/baron/src/baron}
"$BARON" -D MASTER=0 -D DISC=0 -D ORIGINAL=1 -p "$OUT/b" --inf --symbols "$OUT/b/symbols.json" "$OUT/holedout.6502" "$TOP/src/driver2.6502" "$TOP/src/ffee.6502"
"$BARON" -D MASTER=1 -D DISC=0 -D ORIGINAL=1 -p "$OUT/master" --inf --symbols "$OUT/master/symbols.json" "$OUT/holedout.6502"
if cmp -s "$OUT/b/C.CD" "$ORIG/C_CD"; then echo "padding had no effect"; exit 1; fi
"$T/patchdisc.sh" "$OUT/holedout.ssd" "$ORIG" "$OUT/b" "$OUT/master"
FAIL=0
for M in b master; do
    ${NODE:-node} "$T/hole_screen.mjs" "$ORIGDISC" "$OUT/orig_$M" $M 2>/dev/null | grep -v '^Loading'
    ${NODE:-node} "$T/hole_screen.mjs" "$OUT/holedout.ssd" "$OUT/shift_$M" $M 2>/dev/null | grep -v '^Loading'
    if cmp -s "$OUT/orig_$M.bin" "$OUT/shift_$M.bin"; then echo "$M: same view"; else echo "$M: VIEW DIFFERS"; FAIL=1; fi
done
. "$T/recordings.sh"
PIDS=
for N in ${SHIFT_ROUNDS-stroke}; do
    R=$(grep "^$N=main:" "$REC/rounds/list") || { echo "no round $N on the main disc in recordings/rounds/list"; exit 1; }
    R=${R#*=main:}; L=${R%%:*}; F=${R#*:}
    case $L in C|G|D) AGAIN=1;; *) AGAIN=2;; esac # the menu of the disc's two courses
    for M in b master; do
        O=$REC/rounds/$N-$M
        is_stamped "$O" "$(round_stamp main "$L" "$F" "$M")" ||
            { echo "recordings/rounds/$N-$M wasn't made by this harness (round.mjs, beeb.mjs, jsbeeb): make rounds records it again"; exit 1; }
        if [ $M = master ]; then K=$AGAIN; else K=$L; fi
        AGAIN=$AGAIN PLAN=$O/shots.json ${NODE:-node} "$T/round.mjs" "$OUT/holedout.ssd" "$OUT/$M/symbols.json" $M "$K" "$F" \
            "$OUT/$N-$M" > "$OUT/$N-$M.log" 2>&1 & PIDS="$PIDS $!"
    done
done
for P in $PIDS; do wait "$P" || FAIL=1; done
for N in ${SHIFT_ROUNDS-stroke}; do for M in b master; do
    O=$REC/rounds/$N-$M; W=$OUT/$N-$M; SAME=0; DIFF=0
    for B in $( (cd "$O" && ls *.bin; cd "$W" 2>/dev/null && ls *.bin) | sort -u); do
        if cmp -s "$O/$B" "$W/$B"; then SAME=$((SAME + 1)); else DIFF=$((DIFF + 1)); echo "$N-$M $B: DIFFERS or missing"; fi
    done
    echo "$N, $M: $SAME screens the same, $DIFF not"; tail -1 "$W.log" | grep -q '^Error' && tail -3 "$W.log"
    [ $DIFF = 0 ] || FAIL=1
done; done
exit $FAIL
