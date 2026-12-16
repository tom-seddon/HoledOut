# The original game's recordings, which the checks compare the improved game with: sourced by view_check.sh,
# views_short.sh and round_check.sh (T is the tools directory). They are committed, in recordings/ (RECORDINGS, in the
# environment, is somewhere else to keep them):
#   views/DISCNAME-LETTER-MODEL/   a course's views: NN-S.bin (views.mjs), from the tee and after RECORDED_SHOTS shots
#   rounds/NAME-MODEL/             a round's: its screens (*.bin) and the shots it chose, shots.json (round.mjs)
#   rounds/list                    the rounds kept there (round_check.sh's NAME=ROUND, one a line), and make rounds's default
# each with its run's output, log (the checks read the original's times from it), and stamp: a checksum of what made it.
# They are made again, by the check that finds it so, when the stamp isn't today's: the harness or jsbeeb has changed.
# Then commit them with the change. Each is recorded in BUILD, with its screenshots (*.png, left there), and copied
# here only once the run has finished. Anything else recorded (shorter rounds, other rounds, more shots) stays in BUILD.
REC=${RECORDINGS:-$T/../recordings}
RECORDED_SHOTS=4
views_stamp() { cat "$T/views.mjs" "$T/beeb.mjs" "$T/../package-lock.json" | cksum; }
# round_stamp DISCNAME LETTER FRONT MODEL
round_stamp() { { cat "$T/round.mjs" "$T/beeb.mjs" "$T/../package-lock.json"; echo "$* ${HOLES:-18}"; } | cksum; }
# is_stamped DIR STAMP: whether DIR's recording is a finished one that STAMP made
is_stamped() { [ -f "$1/stamp" ] && [ "$(cat "$1/stamp")" = "$2" ]; }
# is_recorded NAME=ROUND: whether this round's original is one of those kept in recordings/
is_recorded() { [ "${HOLES:-18}" = 18 ] && grep -qxF -- "$1" "$REC/rounds/list"; }
# keep OUT DIR STAMP: a finished run's files, from OUT and OUT.log, to DIR; the stamp last, so that a copy cut short isn't taken for whole
keep() {
    if [ "$1" != "$2" ]; then
        rm -rf "$2"; mkdir -p "$2"
        cp "$1"/*.bin "$2/"
        if [ -f "$1/shots.json" ]; then cp "$1/shots.json" "$2/"; fi
    fi
    cp "$1.log" "$2/log"
    echo "$3" > "$2/stamp"
}
