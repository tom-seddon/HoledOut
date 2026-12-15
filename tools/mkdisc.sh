#!/bin/sh
# The improved game's disc, all six courses on one: the front end (!BOOT), the original's spt, the built FFEE,
# DRIVER, C.CD (Model B) and C.CB (sideways RAM) with its renderer for one bank (C.SWR) or two (C.SW2), their menus (H.MENUB,
# H.MENUS), and the packed files, each with its .inf (PACKDIR: the course files H.NAMEn, tools/mkcourses.py, and
# SCREEN, tools/mkscreen.py). TRACKS is 40 or 80.
# usage: mkdisc.sh OUT.ssd TRACKS ORIGDIR BDIR MASTERDIR SWR2DIR PACKDIR
set -e
OUT=$1; TRACKS=$2; ORIG=$3; B=$4; MASTER=$5; SWR2=$6; PACKED=$7
STAGE=$OUT.files
rm -rf "$STAGE"; mkdir -p "$STAGE"
# FILE as catalogue name NAME (DIR.NAME), with Baron's .inf beside it for the load and start addresses
built() {
    cp "$1" "$STAGE/$2"
    echo "$3 $(cut -d' ' -f2 "$1.inf") $(cut -d' ' -f3 "$1.inf") L" > "$STAGE/$2.inf"
}
# an original file as it was
orig() {
    cp "$ORIG/$1" "$ORIG/$1.inf" "$STAGE"/
}
built "$B/!BOOT" BOOT '$.!BOOT'
orig spt
built "$B/FFEE" FFEE '$.FFEE'
built "$B/DRIVER" DRIVER '$.DRIVER'
built "$B/C.CD" C_CD 'C.CD'
built "$MASTER/C.CB" C_CB 'C.CB'
built "$MASTER/C.SWR" C_SWR 'C.SWR'
built "$SWR2/C.SW2" C_SW2 'C.SW2'
built "$B/H.MENUB" H_MENUB 'H.MENUB'
built "$MASTER/H.MENUS" H_MENUS 'H.MENUS'
cp "$PACKED"/* "$STAGE"/
if [ "$TRACKS" = 40 ]; then FORTY=--40; else FORTY=; fi
${PYTHON3:-python3} "$(dirname "$0")/../submodules/beeb/bin/ssd_create.py" $FORTY -t "HOLED OUT" -4 2 -o "$OUT" \
    $(ls -d "$STAGE"/* | grep -v '\.inf$')
