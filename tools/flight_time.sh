#!/bin/sh
# The work in each step of the ball's flight, in 4 shots on every hole of every course, on each of MODELS (default "b swr1 swr2 master"):
# the longest, how many are over 20 ms and over 19, and how many took a frame more than FRAMES (default 1, the ball's top speed). About 1
# minute a machine on 16 cores. Exits 1 if any step took more. Needs make disc. See flight_time.mjs.
# usage: flight_time.sh BUILD [MODELS]   (make flight_times)
T=$(cd "$(dirname "$0")" && pwd)
if [ "$1" = --one ]; then # --one BUILD MODEL:COURSE:FIRST
    BUILD=$2; IFS=:; set -- $3; unset IFS
    case $1 in b) D=b;; *) D=master;; esac # the machine's build
    O=$BUILD/flight_times/$1-$2-$3
    TIMES=$O.txt SHOTS=4 ${NODE:-node} --import "$T/flight_time.mjs" "$T/views.mjs" "$BUILD/disc/holedout.ssd" \
        "$BUILD/asm/main/$D/symbols.json" "$1" "$2" "$O" "$3" $(($3 + 2)) > "$O.log" 2>&1 || { echo "$O: failed"; tail -3 "$O.log"; }
    exit 0
fi
BUILD=${1:?usage: flight_time.sh BUILD [MODELS]}; MODELS=${2:-b swr1 swr2 master}
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
OUT=$BUILD/flight_times
rm -rf "$OUT"; mkdir -p "$OUT"
for M in $MODELS; do for C in 1 2 3 4 5 6; do for H in 1 4 7 10 13 16; do echo "$M:$C:$H"; done; done; done |
    xargs -n 1 -P "$JOBS" "$T/flight_time.sh" --one "$BUILD"
BAD=0
for M in $MODELS; do
    cat "$OUT/$M"-*.txt | awk -v m="$M" '{ n++; if ($1 > 20) a++; if ($1 > 19) b++; if (/LATE/) l++; if ($1 > x) { x = $1; w = $0 } }
        END { printf "%s: %d steps, %d over 20 ms, %d over 19, %d took a frame more; the longest %s\n", m, n, a, b, l, w; exit !n || l > 0 }' || BAD=1
done
exit $BAD
