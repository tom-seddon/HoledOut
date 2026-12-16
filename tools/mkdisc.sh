#!/bin/sh
# The improved game's disc, all six courses on one: the front end (!BOOT), the built FFEE, the menus for later rounds
# (H.MENUB, H.MENUS), and the packed files, each with its .inf (PACKDIR: the game, C.CD, for a 32K Model B, and C.CB,
# for sideways RAM, and its renderer, C.SW2, tools/mkcode.py; the course
# files H.NAMEn, tools/mkcourses.py; and SCREEN, tools/mkscreen.py). TRACKS is 40 or 80.
# usage: mkdisc.sh OUT.ssd TRACKS BDIR MASTERDIR PACKDIR
set -e
OUT=$1; TRACKS=$2; B=$3; MASTER=$4; PACKED=$5
STAGE=$OUT.files
rm -rf "$STAGE"; mkdir -p "$STAGE"
# FILE as catalogue name NAME (DIR.NAME), with Baron's .inf beside it for the load and start addresses
built() {
    cp "$1" "$STAGE/$2"
    echo "$3 $(cut -d' ' -f2 "$1.inf") $(cut -d' ' -f3 "$1.inf") L" > "$STAGE/$2.inf"
}
built "$B/!BOOT" BOOT '$.!BOOT'
built "$B/FFEE" FFEE '$.FFEE'
built "$B/H.MENUB" H_MENUB 'H.MENUB'
built "$MASTER/H.MENUS" H_MENUS 'H.MENUS'
cp "$PACKED"/* "$STAGE"/
if [ "$TRACKS" = 40 ]; then FORTY=--40; else FORTY=; fi
${PYTHON3:-python3} "$(dirname "$0")/../submodules/beeb/bin/ssd_create.py" $FORTY -t "HOLED OUT" -4 2 -o "$OUT" \
    $(ls -d "$STAGE"/* | grep -v '\.inf$')
