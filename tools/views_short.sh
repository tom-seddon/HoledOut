#!/bin/sh
# A short set of make views, for checking a change quickly: Cone Links 1-9 and Eagle Park 1-3, from the tee and after
# two shots, on each of MODELS (default "b swr1 swr2 master": 144 views), the improved disc against the original's views, byte
# for byte. Those are recordings/views (recordings.sh). If another harness made them, this says so and stops: run make views, which
# makes them again. Prints the mean times of both over the set. Runs JOBS emulators at once (default: the number of
# CPUs). Exits 1 if a view differs or is missing.
# usage: views_short.sh BUILD [MODELS]   (make views_short)
T=$(cd "$(dirname "$0")" && pwd)
. "$T/recordings.sh"
if [ "$1" = --one ]; then # --one BUILD MODEL:DISCNAME:LETTER:KEY:FIRST:LAST
    BUILD=$2; IFS=:; set -- $3; unset IFS
    case $1 in b) D=b;; swr1) D=master;; *) D=swr2;; esac # the machine's build
    SYM=$BUILD/asm/main/$D/symbols.json
    O=$BUILD/views/short/$2-$3-$1-$5
    SHOTS=2 ${NODE:-node} "$T/views.mjs" "$BUILD/disc/holedout.ssd" "$SYM" "$1" "$4" "$O" "$5" "$6" > "$O.log" 2>&1 ||
        { echo "$O: failed"; tail -3 "$O.log"; }
    exit 0
fi
BUILD=${1:?usage: views_short.sh BUILD [MODELS]}; MODELS=${2:-b swr1 swr2 master}
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)}
OUT=$BUILD/views/short
for M in $MODELS; do for C in main-C extra1-E; do
    case $M in swr*) O=$C-b;; *) O=$C-$M;; esac
    is_stamped "$REC/views/$O" "$(views_stamp)" ||
        { echo "recordings/views/$O wasn't made by this harness (views.mjs, beeb.mjs, jsbeeb): make views records it again"; exit 1; }
done; done
rm -rf "$OUT"; mkdir -p "$OUT"
for M in $MODELS; do
    for S in main:C:1:1:3 main:C:1:4:6 main:C:1:7:9 extra1:E:4:1:3; do echo "$M:$S"; done
done | xargs -n 1 -P "$JOBS" "$T/views_short.sh" --one "$BUILD"
SAME=0; FAIL=0
for M in $MODELS; do
    case $M in swr*) OM=b;; *) OM=$M;; esac # swr1 and swr2 are compared with the original on a Model B
    : > "$OUT/$M.orig"; : > "$OUT/$M.new"
    for S in main-C:1 main-C:4 main-C:7 extra1-E:1; do
        C=${S%:*}; F=${S#*:}
        cat "$OUT/$C-$M-$F.log" >> "$OUT/$M.new"
        for H in $F $((F + 1)) $((F + 2)); do for K in 0 1 2; do
            V=0$H-$K.bin
            if cmp -s "$OUT/$C-$M-$F/$V" "$REC/views/$C-$OM/$V"; then SAME=$((SAME + 1))
            else echo "$C $M $V: DIFFERS (or is missing)"; FAIL=1; fi
            grep -h " hole $H shot $K:" "$REC/views/$C-$OM/log" >> "$OUT/$M.orig"
        done; done
    done
    for W in orig new; do
        awk -v n="$M $W" '/shot 0:/ { sub(/.*: /, ""); t += $0; a++ } / shot [12]:/ { sub(/.*: /, ""); s += $0; b++ }
            END { if (a && b) printf "%s: mean %.2f s from the tee (%d), %.2f s after a shot (%d)\n", n, t / a, a, s / b, b }' \
            "$OUT/$M.$W"
    done
done
echo "$SAME views the same"
exit $FAIL
