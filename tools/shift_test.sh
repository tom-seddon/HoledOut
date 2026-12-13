#!/bin/sh
# Relocation test: assemble src/holedout.6502 with PAD bytes inserted before L1143 (only reached by DRIVER's jump),
# so everything after it moves, then play hole 1 from that disc on a Model B and a Master and compare the finished
# view with the original disc's, byte for byte. An address left as a number in the source shows up as a difference
# (or a crash).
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
"$BARON" -D MASTER=0 -D DISC=0 -D ORIGINAL=1 -p "$OUT/b" --inf "$OUT/holedout.6502" "$TOP/src/driver2.6502" "$TOP/src/ffee.6502"
"$BARON" -D MASTER=1 -D DISC=0 -D ORIGINAL=1 -p "$OUT/master" --inf "$OUT/holedout.6502"
if cmp -s "$OUT/b/C.CD" "$ORIG/C_CD"; then echo "padding had no effect"; exit 1; fi
"$T/patchdisc.sh" "$OUT/holedout.ssd" "$ORIG" "$OUT/b" "$OUT/master"
FAIL=0
for M in b master; do
    ${NODE:-node} "$T/hole_screen.mjs" "$ORIGDISC" "$OUT/orig_$M" $M 2>/dev/null | grep -v '^Loading'
    ${NODE:-node} "$T/hole_screen.mjs" "$OUT/holedout.ssd" "$OUT/shift_$M" $M 2>/dev/null | grep -v '^Loading'
    if cmp -s "$OUT/orig_$M.bin" "$OUT/shift_$M.bin"; then echo "$M: same view"; else echo "$M: VIEW DIFFERS"; FAIL=1; fi
done
exit $FAIL
