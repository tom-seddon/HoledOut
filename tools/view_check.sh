#!/bin/sh
# The view from every tee (tools/tee_views.mjs) of every course, on a Model B and a Master: the improved game
# (build/disc/NAME.ssd, symbols from build/asm/NAME) against the original discs (orig/hfe, symbols from the
# byte-identical build/check/NAME), compared byte for byte. The original's views are kept in BUILD/views/orig and
# made only if missing. Runs JOBS emulators at once (default: the number of CPUs). Prints each difference and the
# mean drawing times, and exits 1 if there is a difference. SPAN_CHECK=1 passes on to tee_views.mjs.
# usage: view_check.sh BUILD [MODELS [COURSES]]   e.g. view_check.sh build "b" "main:C extra1:E"
set -e
T=$(cd "$(dirname "$0")" && pwd)
if [ "$1" = --one ]; then # --one BUILD orig|new DISCNAME LETTER MODEL: one course's views
    BUILD=$2; WHAT=$3; NAME=$4; LETTER=$5; MODEL=$6
    case $NAME in
        main) HFE=orig/hfe/Holed_Out_FSD0121_1.hfe;;
        extra1) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_1_FSD0298_1.hfe;;
        extra2) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_2_FSD0299_1.hfe;;
    esac
    if [ "$WHAT" = orig ]; then DISC=$HFE; SYM=$BUILD/check/$NAME/$MODEL/symbols.json
    else DISC=$BUILD/disc/$NAME.ssd; SYM=$BUILD/asm/$NAME/$MODEL/symbols.json; fi
    # a course's key on a Master: 1 for the disc's first course, 2 for its second
    KEY=$LETTER
    if [ "$MODEL" = master ]; then case $LETTER in C|G|D) KEY=1;; *) KEY=2;; esac; fi
    OUT=$BUILD/views/$WHAT/$NAME-$LETTER-$MODEL
    rm -rf "$OUT"; mkdir -p "$OUT"
    ${NODE:-node} "$T/tee_views.mjs" "$DISC" "$SYM" "$MODEL" "$KEY" "$OUT" > "$OUT.log" 2>&1 ||
        { echo "$OUT: failed"; tail -3 "$OUT.log"; exit 1; }
    exit 0
fi
BUILD=$1; MODELS=${2:-"b master"}
COURSES=${3:-"main:C main:P extra1:G extra1:E extra2:D extra2:O"}
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
FAIL=0
for M in $MODELS; do for C in $COURSES; do
    D=${C%%:*}; L=${C##*:}
    [ -f "$BUILD/views/orig/$D-$L-$M/18.bin" ] || echo "$BUILD orig $D $L $M"
    echo "$BUILD new $D $L $M"
done; done | xargs -n 5 -P "$JOBS" "$0" --one || FAIL=1
SAME=0
for M in $MODELS; do for C in $COURSES; do
    D=${C%%:*}-${C##*:}-$M
    for N in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18; do
        if cmp -s "$BUILD/views/orig/$D/$N.bin" "$BUILD/views/new/$D/$N.bin"; then SAME=$((SAME + 1))
        else echo "$D hole $N: VIEW DIFFERS (see $BUILD/views/new/$D/$N.png)"; FAIL=1; fi
    done
done; done
echo "$SAME views the same"
# the mean time from loading a hole to the last change on screen, per machine (tee_views.mjs's times)
for M in $MODELS; do for W in orig new; do
    for C in $COURSES; do cat "$BUILD/views/$W/${C%%:*}-${C##*:}-$M.log"; done |
        sed -n 's/.* hole [0-9]*: \([0-9.]*\)s$/\1/p' |
        awk -v m="$M" -v w="$W" '{ t += $1; n++ } END { if (n) printf "%s %s: mean %.2f s over %d holes\n", m, w, t / n, n }'
done; done
exit $FAIL
