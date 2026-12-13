#!/bin/sh
# For shift_test.sh: a 40 track SSD from an original disc's files (ORIGDIR, from dfsextract.py), with the files assembled
# into BDIR (C.CD, DRIVER, DRIVER2, FFEE) and MASTERDIR (C.CB) in place of the originals.
# usage: patchdisc.sh OUT.ssd ORIGDIR BDIR MASTERDIR
set -e
OUT=$1; ORIG=$2; B=$3; MASTER=$4
STAGE=$OUT.files
rm -rf "$STAGE"; mkdir -p "$STAGE"
cp "$ORIG"/* "$STAGE"/
# A built file, FILE, as NAME: the original's catalogue entry, with the start address the build gives it.
built() {
    cp "$1" "$STAGE/$2"
    awk -v exec="$(cut -d' ' -f3 "$1.inf")" '{ $3 = exec; print }' "$ORIG/$2.inf" > "$STAGE/$2.inf"
}
built "$B/C.CD" C_CD
built "$B/DRIVER" DRIVER
built "$B/DRIVER2" DRIVER2
built "$B/FFEE" FFEE
built "$MASTER/C.CB" C_CB
${PYTHON3:-python3} "$(dirname "$0")/../submodules/beeb/bin/ssd_create.py" --40 -t "HOLED OUT" -4 2 -o "$OUT" \
    $(ls -d "$STAGE"/* | grep -v '\.inf$')
