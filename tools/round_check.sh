#!/bin/sh
# Whole rounds (tools/round.mjs), the improved game against the original, byte for byte: for each machine in MODELS (b,
# swr1, swr2, master, as for view_check.sh: swr1 and swr2 are compared with the original on a Model B) and each ROUND in ROUNDS, a round
# played on both, every saved screen compared (each view, each hole's scores, and the next round's first view, the same
# course chosen again from the menu that follows the round). HOLES (env, default 18) ends each round sooner. A ROUND is
# DISCNAME:LETTER:FRONT, the course and the front end's answers for round.mjs (e.g. main:C:S,1,RET,R,1 or
# main:P:M,RET,R,1,RET,L,4); NAME names its output (RD/WHAT/NAME-MODEL, RD being BUILD/rounds for whole rounds and
# BUILD/rounds/holesN for HOLES=N, so that shorter rounds keep their own originals and leave the whole ones be). The
# improved game's round plays the original's shots (its shots.json, round.mjs's PLAN), so it runs once the original's
# has finished. The original's rounds are kept, whole rounds in recordings/rounds/list there (recordings.sh) and any others in
# RD/orig: one is played again only if it didn't finish or round.mjs, beeb.mjs, the jsbeeb version (package-lock.json)
# or the round's arguments have changed since (its stamp). Runs up to JOBS emulators
# at once (default: the number of CPUs; each takes a slot, a directory in RD/slots), the longest rounds started first
# (originals to play before kept ones, then by players, RETURNs in FRONT) so that they get the fast cores; exits 1 on
# any difference. A machine NAME-net (swr1-net, swr2-net, master-net) is the same machine loading the improved game from
# jsbeeb's emulated Econet file server (round.mjs, tools/net.mjs), compared with the original on NAME's original
# machine; it plays only the rounds named in NET_ROUNDS (env, default stroke).
# usage: round_check.sh BUILD "MODELS" "NAME=ROUND ..."
set -e
T=$(cd "$(dirname "$0")" && pwd)
. "$T/recordings.sh"
# a slot for one emulator: wait for one of JOBS to be free
acquire() {
    [ -d "$RD/slots" ] || { echo "no $RD/slots" >&2; exit 1; }
    while :; do
        i=1
        while [ $i -le "$JOBS" ]; do
            if mkdir "$RD/slots/$i" 2>/dev/null; then SLOT=$i; return; fi
            i=$((i + 1))
        done
        sleep 2
    done
}
# where a BUILD's rounds of HOLES holes go
rd() { if [ "${HOLES:-18}" = 18 ]; then echo "$1/rounds"; else echo "$1/rounds/holes$HOLES"; fi; }
# kept NAME DISCNAME LETTER FRONT ORIGMODEL: where that original's round is kept
kept() { if is_recorded "$1=$2:$3:$4"; then echo "$REC/rounds/$1-$5"; else echo "$RD/orig/$1-$5"; fi; }
if [ "$1" = --group ]; then # --group BUILD NAME DISCNAME LETTER FRONT ORIGMODEL "MODELS": the original, then the improved
    BUILD=$2; NAME=$3; DNAME=$4; LETTER=$5; FRONT=$6; OM=$7; RD=$(rd "$BUILD")
    O=$(kept "$NAME" "$DNAME" "$LETTER" "$FRONT" "$OM"); STAMP=$(round_stamp "$DNAME" "$LETTER" "$FRONT" "$OM")
    if is_stamped "$O" "$STAMP"; then
        echo "$O: kept"
    else
        "$0" --one "$BUILD" orig "$NAME" "$DNAME" "$LETTER" "$FRONT" "$OM" || exit 1
        keep "$RD/orig/$NAME-$OM" "$O" "$STAMP"
    fi
    FAIL=0
    PIDS=
    for M in $8; do "$0" --one "$BUILD" new "$NAME" "$DNAME" "$LETTER" "$FRONT" "$M" "$O/shots.json" & PIDS="$PIDS $!"; done
    for P in $PIDS; do wait "$P" || FAIL=1; done
    exit $FAIL
fi
if [ "$1" = --one ]; then # --one BUILD orig|new NAME DISCNAME LETTER FRONT MODEL [PLAN]
    BUILD=$2; WHAT=$3; NAME=$4; DNAME=$5; LETTER=$6; FRONT=$7; MODEL=$8; RD=$(rd "$BUILD")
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
    OUT=$RD/$WHAT/$NAME-$MODEL
    rm -rf "$OUT"; mkdir -p "$OUT"
    acquire
    trap 'rmdir "$RD/slots/$SLOT"' EXIT
    ${NODE:-node} "$T/round.mjs" "$DISC" "$SYM" "$MODEL" "$KEY" "$FRONT" "$OUT" > "$OUT.log" 2>&1 ||
        { echo "$OUT: failed"; tail -3 "$OUT.log"; exit 1; }
    exit 0
fi
BUILD=$1; MODELS=${2:-"b swr1 swr2 master"}; ROUNDS=$3; RD=$(rd "$BUILD")
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
export JOBS
rm -rf "$RD/slots"; mkdir -p "$RD/slots"
FAIL=0
origof() { case $1 in *-net) origof "${1%-net}";; swr*) echo b;; *) echo "$1";; esac; }
# plays MODEL NAME: whether MODEL plays the round NAME (a -net machine, only those in NET_ROUNDS)
plays() { case $1 in *-net) case " ${NET_ROUNDS-stroke} " in *" $2 "*) return 0;; *) return 1;; esac;; esac; return 0; }
# a group per round and original machine: the original's round, then the improved game's on each machine compared with
# it. Longest first: a sort key (1 if the original is to be played, then the number of players), then the group's
# arguments, a tab between each. Every group may start at once: the slots limit the emulators.
for R in $ROUNDS; do
    N=${R%%=*}; R=${R#*=}; D=${R%%:*}; R=${R#*:}; L=${R%%:*}; F=${R#*:}
    P=$(printf '%s' "$F" | tr ',' '\n' | grep -c '^RET$' || true)
    for OM in $(for M in $MODELS; do origof "$M"; done | sort -u); do
        NEW=$(for M in $MODELS; do if [ "$(origof "$M")" = "$OM" ] && plays "$M" "$N"; then printf '%s ' "$M"; fi; done)
        [ -n "$NEW" ] || continue # none plays it (a -net machine's original, a round not in NET_ROUNDS): xargs drops an empty argument
        if is_stamped "$(kept "$N" "$D" "$L" "$F" "$OM")" "$(round_stamp "$D" "$L" "$F" "$OM")"; then K=0; else K=1; fi
        printf '%s%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$K" "$P" "$BUILD" "$N" "$D" "$L" "$F" "$OM" "${NEW% }"
    done
done | sort -t "$(printf '\t')" -k1,1nr | cut -f2- | tr '\t\n' '\0\0' | xargs -0 -n 7 -P 1000 "$0" --group || FAIL=1
SAME=0
for M in $MODELS; do for R in $ROUNDS; do
    N=${R%%=*}; P=${R#*=}; D=${P%%:*}; P=${P#*:}; L=${P%%:*}; F=${P#*:}
    plays "$M" "$N" || continue
    O=$(kept "$N" "$D" "$L" "$F" "$(origof "$M")"); W=$RD/new/$N-$M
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
