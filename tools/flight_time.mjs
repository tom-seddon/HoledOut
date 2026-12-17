// The work in each step of the ball's flight (L24B8's loop), from the vsync it waits for to its next wait: it has to fit in
// the frames a step has, 20 ms each, or the step takes a frame more and the ball's pace falters. Played at FRAMES frames a step (env,
// default 1, the top speed, whose steps have the least time). Loaded into views.mjs, which plays
// the shots, so it sees every hole's. Prints to TIMES (a file): ms, hole-shot, step, and the ms of its drawing, its sums for
// the ball's movement (with the trees' tests) and for its places on the screen; and the steps that took more frames.
// Run by flight_time.sh, the improved game only.
// usage: TIMES=out.txt SHOTS=4 node --import ./tools/flight_time.mjs tools/views.mjs DISC SYMBOLS MACHINE COURSE OUTDIR [FIRST [LAST]]
import { MachineSession } from "../node_modules/jsbeeb/src/machine-session.js";
import { symbols } from "./beeb.mjs";
import { writeFileSync } from "node:fs";
const L = symbols(process.argv[3]), first = +(process.argv[7] || 1), FRAMES = +process.env.FRAMES || 1, LATE = (FRAMES * 20 + (+process.env.SLACK || 10)) * 2000;
const rows = [], autoboot = MachineSession.prototype.autoboot;
let hole = first - 1, shot = 0, n = 0, step = null, inStep = false, waited = false, before = 0;
const stop = () => { step = null; inStep = waited = false; before = 0; };
MachineSession.prototype.autoboot = function () {
    this.onExecute((pc) => {
        const t = this.elapsedCycles;
        if (pc === L.L24B8) {
            if (step) step.moved = t;
            inStep = true;
        } else if (pc === L.L2C51 && inStep) {
            if (step) rows.push({ ...step, end: t });
            step = null;
            [inStep, waited] = [false, true];
        } else if (pc === L.L27F4 && waited) {
            waited = false;
            step = { t, view: `${hole}-${shot}`, n: n++, late: before && t - before > LATE };
            before = t;
        } else if (pc === L.L2530 && step) step.drawn = t;
        else if (pc === L.L2464) { shot++; n = 0; stop(); } // the swing is over: a shot's flight next
        else if (pc === L.L2F0B) { hole = this.readMemory(L.L2F09, 1)[0]; hole = L.M2EEA === undefined ? hole - 0x40 : (hole - 0x80) / 3 + 1; shot = 0; stop(); this.writeMemory(L.flight_wait + 1, [FRAMES - 1]); }
        else if (pc === L.L2D30) stop(); // a view
    });
    return autoboot.call(this);
};
process.on("exit", () => {
    const ms = (c) => (c / 2000).toFixed(2);
    rows.sort((a, b) => (b.end - b.t) - (a.end - a.t));
    writeFileSync(process.env.TIMES, rows.map((r) => `${ms(r.end - r.t)} ms, hole-shot ${r.view} step ${r.n}: drawing ` +
        `${ms(r.drawn - r.t)}, movement ${ms(r.moved - r.drawn)}, places ${ms(r.end - r.moved)}${r.late ? " LATE" : ""}\n`).join(""));
});
