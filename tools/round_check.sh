#!/bin/sh
# Whole rounds (tools/round.mjs), the improved game against the original, byte for byte: for each machine in MODELS
# (b, bsw, master, as for view_check.sh: bsw is compared with the original on a Model B) and each ROUND in ROUNDS, a
# round played on both, every saved screen compared (each view, each hole's scores, and the next round's first view, the
# same course chosen again from the menu that follows the round). HOLES (env, default 18) ends each round sooner. A ROUND is
# DISCNAME:LETTER:FRONT, the course and the front end's answers for round.mjs (e.g. main:C:S,1,RET,R,1 or
# main:P:M,RET,R,1,RET,L,4); NAME names its output (BUILD/rounds/WHAT/NAME-MODEL). The improved game's round plays the
# original's shots (its shots.json, round.mjs's PLAN), so it runs once the original's has finished. The original's
# rounds are kept: one is played again only if it didn't finish or round.mjs, beeb.mjs, the jsbeeb version
# (package-lock.json) or the round's arguments have changed since (its stamp). Runs JOBS rounds at once (default: the
# number of CPUs); exits 1 on any difference.
# usage: round_check.sh BUILD "MODELS" "NAME=ROUND ..."
set -e
T=$(cd "$(dirname "$0")" && pwd)
stamp() { { cat "$T/round.mjs" "$T/beeb.mjs" "$T/../package-lock.json"; echo "$* ${HOLES:-18}"; } | cksum; }
if [ "$1" = --group ]; then # --group BUILD NAME DISCNAME LETTER FRONT ORIGMODEL "MODELS": the original, then the improved
    BUILD=$2; NAME=$3; DNAME=$4; LETTER=$5; FRONT=$6; OM=$7
    O=$BUILD/rounds/orig/$NAME-$OM
    if [ -f "$O/stamp" ] && [ "$(cat "$O/stamp")" = "$(stamp "$DNAME" "$LETTER" "$FRONT" "$OM")" ]; then
        echo "$O: kept"
    else
        "$0" --one "$BUILD" orig "$NAME" "$DNAME" "$LETTER" "$FRONT" "$OM" || exit 1
        stamp "$DNAME" "$LETTER" "$FRONT" "$OM" > "$O/stamp"
    fi
    FAIL=0
    PIDS=
    for M in $8; do "$0" --one "$BUILD" new "$NAME" "$DNAME" "$LETTER" "$FRONT" "$M" "$O/shots.json" & PIDS="$PIDS $!"; done
    for P in $PIDS; do wait "$P" || FAIL=1; done
    exit $FAIL
fi
if [ "$1" = --one ]; then # --one BUILD orig|new NAME DISCNAME LETTER FRONT MODEL [PLAN]
    BUILD=$2; WHAT=$3; NAME=$4; DNAME=$5; LETTER=$6; FRONT=$7; MODEL=$8
    case $DNAME in
        main) HFE=orig/hfe/Holed_Out_FSD0121_1.hfe;;
        extra1) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_1_FSD0298_1.hfe;;
        extra2) HFE=orig/hfe/Holed_Out_Extra_Courses_Vol_2_FSD0299_1.hfe;;
    esac
    if [ "$WHAT" = orig ]; then
        DISC=$HFE; SYM=$BUILD/check/$DNAME/$MODEL/symbols.json
        case $LETTER in C|G|D) AGAIN=1;; *) AGAIN=2;; esac # the menu of the disc's two courses
        export AGAIN
        KEY=$LETTER
        if [ "$MODEL" = master ]; then KEY=$AGAIN; fi
    else
        DISC=$BUILD/disc/holedout.ssd
        if [ "$MODEL" = b ]; then SYM=$BUILD/asm/main/b/symbols.json; else SYM=$BUILD/asm/main/master/symbols.json; fi
        case $LETTER in C) KEY=1;; P) KEY=2;; G) KEY=3;; E) KEY=4;; D) KEY=5;; O) KEY=6;; esac
        export AGAIN=$KEY PLAN=$9
    fi
    OUT=$BUILD/rounds/$WHAT/$NAME-$MODEL
    rm -rf "$OUT"; mkdir -p "$OUT"
    ${NODE:-node} "$T/round.mjs" "$DISC" "$SYM" "$MODEL" "$KEY" "$FRONT" "$OUT" > "$OUT.log" 2>&1 ||
        { echo "$OUT: failed"; tail -3 "$OUT.log"; exit 1; }
    exit 0
fi
BUILD=$1; MODELS=${2:-"b bsw master"}; ROUNDS=$3
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
FAIL=0
origof() { if [ "$1" = bsw ]; then echo b; else echo "$1"; fi; }
# a group per round and original machine: the original's round, then the improved game's on each machine compared with it
for R in $ROUNDS; do
    N=${R%%=*}; R=${R#*=}; D=${R%%:*}; R=${R#*:}; L=${R%%:*}; F=${R#*:}
    for OM in $(for M in $MODELS; do origof "$M"; done | sort -u); do
        NEW=$(for M in $MODELS; do if [ "$(origof "$M")" = "$OM" ]; then printf '%s ' "$M"; fi; done)
        printf '%s\n' "$BUILD" "$N" "$D" "$L" "$F" "$OM" "${NEW% }"
    done
done | tr '\n' '\0' | xargs -0 -n 7 -P "$JOBS" "$0" --group || FAIL=1
SAME=0
for M in $MODELS; do for R in $ROUNDS; do
    N=${R%%=*}; O=$BUILD/rounds/orig/$N-$(origof "$M"); W=$BUILD/rounds/new/$N-$M
    for F in "$O"/*.bin "$W"/*.bin; do
        B=$(basename "$F")
        if [ ! -f "$O/$B" ] || [ ! -f "$W/$B" ]; then echo "$N-$M $B: only in one of the runs"; FAIL=1
        elif [ "$F" = "$O/$B" ]; then
            if cmp -s "$O/$B" "$W/$B"; then SAME=$((SAME + 1))
            else echo "$N-$M $B: DIFFERS (see $W/${B%.bin}.png)"; FAIL=1; fi
        fi
    done
done; done
echo "$SAME screens the same"
exit $FAIL
