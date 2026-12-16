#!/bin/sh
# The views (tools/views.mjs) of every hole of every course, from the tee and after each of SHOTS shots (default 0),
# on each of MODELS, beeb.mjs's machines (default: b, a 32K Model B; swr1 and swr2, one with one or two banks of sideways
# RAM; and master): the improved game (build/disc/holedout.ssd, all six courses; symbols from build/asm/main, C.CD's on
# b, C.CB's on the others, from asm/main/swr2 where there are two banks) against the original discs (orig/hfe, symbols from the byte-identical build/check/NAME; swr1
# and swr2 are compared with the original on a Model B), byte for byte.
# The original's views are recordings/views (recordings.sh), made again only if missing or made by another harness; with more
# than RECORDED_SHOTS shots, they are kept in BUILD/views/shotsN. Runs JOBS emulators at once (default: the number of CPUs).
# Prints each difference and the mean drawing times, and exits 1 if there is a difference. SPAN_CHECK=1 passes on to views.mjs.
# usage: view_check.sh BUILD [MODELS [COURSES]]   e.g. view_check.sh build "b swr1" "main:C extra1:E"
set -e
T=$(cd "$(dirname "$0")" && pwd)
. "$T/recordings.sh"
SHOTS=${SHOTS:-0}; export SHOTS
# where the original's views are, for this many shots
kept() { if [ "$SHOTS" -le $RECORDED_SHOTS ]; then echo "$REC/views"; else echo "$BUILD/views/shots$SHOTS"; fi; }
if [ "$1" = --one ]; then # --one BUILD orig|new DISCNAME LETTER MODEL: one course's views
    BUILD=$2; WHAT=$3; NAME=$4; LETTER=$5; MODEL=$6
    case $NAME in
        main) HFE=orig/hfe/Holed_Out_FSD0121_1.hfe;;
        extra1) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_1_FSD0298_1.hfe;;
        extra2) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_2_FSD0299_1.hfe;;
    esac
    if [ "$WHAT" = orig ]; then
        DISC=$HFE; SYM=$BUILD/check/$NAME/$MODEL/symbols.json
        # a course's key: its letter in the front end on a Model B; in the game's menu on a Master, 1 for the disc's
        # first course, 2 for its second
        KEY=$LETTER
        if [ "$MODEL" = master ]; then case $LETTER in C|G|D) KEY=1;; *) KEY=2;; esac; fi
        KEPT=$(kept)
        if [ "$SHOTS" -lt $RECORDED_SHOTS ]; then SHOTS=$RECORDED_SHOTS; fi # a recording always has them all
    else
        DISC=$BUILD/disc/holedout.ssd
        case $MODEL in b) D=b;; swr1) D=master;; *) D=swr2;; esac # the machine's build: C.CD, or C.CB with one bank or two
        SYM=$BUILD/asm/main/$D/symbols.json
        # the course's key in the game's menu
        case $LETTER in C) KEY=1;; P) KEY=2;; G) KEY=3;; E) KEY=4;; D) KEY=5;; O) KEY=6;; esac
    fi
    OUT=$BUILD/views/$WHAT/$NAME-$LETTER-$MODEL
    rm -rf "$OUT"; mkdir -p "$OUT"
    ${NODE:-node} "$T/views.mjs" "$DISC" "$SYM" "$MODEL" "$KEY" "$OUT" > "$OUT.log" 2>&1 ||
        { echo "$OUT: failed"; tail -3 "$OUT.log"; exit 1; }
    if [ "$WHAT" = orig ]; then keep "$OUT" "$KEPT/$NAME-$LETTER-$MODEL" "$(views_stamp)"; fi
    exit 0
fi
BUILD=$1; MODELS=${2:-"b swr1 swr2 master"}
COURSES=${3:-"main:C main:P extra1:G extra1:E extra2:D extra2:O"}
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
FAIL=0; KEPT=$(kept); STAMP=$(views_stamp)
# the original's machine for each: swr1 and swr2 are compared with the original on a Model B
origof() { case $1 in swr*) echo b;; *) echo "$1";; esac; }
for M in $MODELS; do for C in $COURSES; do
    D=${C%%:*}; L=${C##*:}; OM=$(origof "$M")
    is_stamped "$KEPT/$D-$L-$OM" "$STAMP" || echo "$BUILD orig $D $L $OM"
    echo "$BUILD new $D $L $M"
done; done | sort -u | xargs -n 5 -P "$JOBS" "$0" --one || FAIL=1
SAME=0
for M in $MODELS; do for C in $COURSES; do
    D=${C%%:*}-${C##*:}-$M; OD=${C%%:*}-${C##*:}-$(origof "$M")
    for N in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18; do
        S=0
        while [ $S -le $SHOTS ]; do
            O=$KEPT/$OD/$N-$S.bin; W=$BUILD/views/new/$D/$N-$S.bin
            # a hole's shots after one with no view (views.mjs) are skipped: both runs must skip the same ones
            if [ ! -f "$O" ] && [ ! -f "$W" ]; then :
            elif cmp -s "$O" "$W"; then SAME=$((SAME + 1))
            else echo "$D hole $N shot $S: VIEW DIFFERS (see $BUILD/views/new/$D/$N-$S.png)"; FAIL=1; fi
            S=$((S + 1))
        done
    done
done; done
echo "$SAME views the same"
# the mean time to draw, per machine (views.mjs's times): from loading a hole to its tee view, and from a shot's last
# key to the next view, flight included
for M in $MODELS; do for W in orig new; do
    for C in $COURSES; do
        C=${C%%:*}-${C##*:}
        if [ $W = orig ]; then cat "$KEPT/$C-$(origof "$M")/log"; else cat "$BUILD/views/new/$C-$M.log"; fi
    done |
        sed -n 's/.* shot \([0-9]*\): \([0-9.]*\)s.*/\1 \2/p' |
        awk -v m="$M" -v w="$W" -v shots="$SHOTS" '$1 <= shots { k = $1 ? "after a shot" : "from the tee"; t[k] += $2; n[k]++ }
            END { for (k in t) printf "%s %s, %s: mean %.2f s over %d views\n", m, w, k, t[k] / n[k], n[k] }'
done; done
exit $FAIL
