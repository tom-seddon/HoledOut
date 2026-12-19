#!/bin/sh
# Rounds of 9 holes, which the original hasn't got: each round in recordings/rounds/list (its course and players) played by the
# improved game on each of MODELS, on src/nine.6502's nine holes (round.mjs's NINE, which checks the holes' order and the score
# card's table). After it the next round is chosen, on one of the three courses no recorded round has, so that all six courses'
# first holes are tried.
# One player: the original's recorded shots, so each hole's views must be the same, byte for byte, as the original's in its
# recorded round of 18 (a hole's views don't depend on the holes before it), and so must the next round's first, as recordings/views
# has it. More players: they play each hole in the order of their scores so far, which 9 holes change, so the original's
# shots don't fit. The first machine (swr2, the fastest here, if it's one of MODELS) chooses its own by trial, and the others play those: every
# screen the same on all of them, the score cards too.
# The screens are in BUILD/rounds/nine/NAME-MODEL, with pictures (the cards are *-scores.png).
# usage: nine_check.sh BUILD "MODELS"
set -e
T=$(cd "$(dirname "$0")" && pwd)
REC=${RECORDINGS:-$T/../recordings}
BUILD=$1; MODELS=${2:-"b swr1 swr2 master"}; OUT=$BUILD/rounds/nine
rm -rf "$OUT"; mkdir -p "$OUT"
# the nine holes of course N (1-6), 2,3,5...
nine() { ${PYTHON3:-python3} -c 'import json, sys
for a in json.load(open(sys.argv[1]))["assemblies"]:
    for s in a["sections"]:
        if "NINE_HOLES" in s.get("assignments", {}):
            print(",".join(str(int(n)) for n in s["assignments"]["NINE_HOLES"]["value"][int(sys.argv[2]) - 1])); sys.exit()
sys.exit("no NINE_HOLES")' "$BUILD/asm/courses/symbols.json" "$1"; }
# ROUND (NAME=DISCNAME:LETTER:FRONT) taken apart, with the next round's course (AGAIN) and that's first hole (A) and recording (FIRST)
parse() {
    N=${1%%=*}; P=${1#*=}; P=${P#*:}; L=${P%%:*}; F=${P#*:}
    case $L in
        C) KEY=1; AGAIN=4; FIRST=extra1-E;;
        P) KEY=2; AGAIN=5; FIRST=extra2-D;;
        G) KEY=3; AGAIN=6; FIRST=extra2-O;;
        *) echo "$N: no next course for $L"; exit 1;;
    esac
    A=$(nine $AGAIN); A=${A%%,*}
}
play() { # MODEL [PLAN], the round being parse's
    if [ "$1" = b ]; then SYM=$BUILD/asm/main/b/symbols.json; else SYM=$BUILD/asm/main/master/symbols.json; fi
    NINE=$(nine $KEY) PLAN=$2 AGAIN=$AGAIN AGAIN_FIRST=$A ${NODE:-node} "$T/round.mjs" "$BUILD/disc/holedout.ssd" \
        "$SYM" "$1" "$KEY" "$F" "$OUT/$N-$1" > "$OUT/$N-$1.log" 2>&1 || { echo "$N-$1: failed"; tail -6 "$OUT/$N-$1.log"; return 1; }
}
SAME=0; BAD=0
same() { if cmp -s "$1" "$2"; then SAME=$((SAME + 1)); else echo "$2: DIFFERS from $1"; BAD=1; fi; }
one() { # MODEL: one player, against the original
    case $1 in swr*) OM=b;; *) OM=$1;; esac
    O=$REC/rounds/$N-$OM; W=$OUT/$N-$1
    play "$1" "$O/shots.json" || return 1
    for H in $(nine $KEY | tr , ' '); do
        H=$(printf %02d "$H")
        for B in $(ls "$O" "$W" | grep "^$H-[0-9]*\.bin$" | sort -u); do same "$O/$B" "$W/$B"; done
    done
    H=$(printf %02d "$A")
    same "$REC/views/$FIRST-$OM/$H-0.bin" "$W/again-$H-00.bin"
    echo "$N-$1: $SAME views the same as the original's"
    return $BAD
}
other() { # MODEL LEAD: more players, against LEAD
    O=$OUT/$N-$2; W=$OUT/$N-$1
    play "$1" "$O/shots.json" || return 1
    for B in $(ls "$O" "$W" | grep '\.bin$' | sort -u); do same "$O/$B" "$W/$B"; done
    echo "$N-$1: $SAME screens the same as $2's"
    return $BAD
}
several() { # more players, on every one of MODELS
    LEAD=${MODELS%% *}
    case " $MODELS " in *" swr2 "*) LEAD=swr2;; esac
    play $LEAD || return 1
    echo "$N-$LEAD: played"
    wait_all "$(for M in $MODELS; do [ "$M" = "$LEAD" ] || echo "$M"; done)" "$LEAD"
}
wait_all() { # MODELS LEAD
    PIDS=; FAIL=0
    for M in $1; do other "$M" "$2" & PIDS="$PIDS $!"; done
    for P in $PIDS; do wait "$P" || FAIL=1; done
    return $FAIL
}
JOBS=; FAIL=0
for R in $(cat "$REC/rounds/list"); do
    parse "$R"
    case $F in
        S,1,*) for M in $MODELS; do one "$M" & JOBS="$JOBS $!"; done;;
        *) several & JOBS="$JOBS $!";;
    esac
done
for J in $JOBS; do wait "$J" || FAIL=1; done
exit $FAIL
