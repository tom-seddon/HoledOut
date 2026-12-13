#!/bin/sh
# The improved game's disc, all six courses on one: the front end (!BOOT), the original's SCREEN and spt, the built
# FFEE, DRIVER, C.CD (Model B) and C.CB (sideways RAM), their menus (H.MENUB, H.MENUS) and the course files
# (tools/mkcourses.py: H.NAMEn). TRACKS is 40 or 80.
# usage: mkdisc.sh OUT.ssd TRACKS ORIGDIR BDIR MASTERDIR COURSEDIR
set -e
OUT=$1; TRACKS=$2; ORIG=$3; B=$4; MASTER=$5; COURSES=$6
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
orig SCREEN
orig spt
built "$B/FFEE" FFEE '$.FFEE'
built "$B/DRIVER" DRIVER '$.DRIVER'
built "$B/C.CD" C_CD 'C.CD'
built "$MASTER/C.CB" C_CB 'C.CB'
built "$B/H.MENUB" H_MENUB 'H.MENUB'
built "$MASTER/H.MENUS" H_MENUS 'H.MENUS'
cp "$COURSES"/H_* "$STAGE"/
if [ "$TRACKS" = 40 ]; then FORTY=--40; else FORTY=; fi
${PYTHON3:-python3} "$(dirname "$0")/../submodules/beeb/bin/ssd_create.py" $FORTY -t "HOLED OUT" -4 2 -o "$OUT" \
    $(ls -d "$STAGE"/* | grep -v '\.inf$')
