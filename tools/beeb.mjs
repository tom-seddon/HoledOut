// Headless jsbeeb helpers for Holed Out.
import { MachineSession } from "../node_modules/jsbeeb/src/machine-session.js";
import { writeFileSync } from "node:fs";

export const ORIGINAL_DISC = "orig/hfe/Holed_Out_FSD0121_1.hfe";

export async function open({ model = "B-DFS1.2", disc = ORIGINAL_DISC } = {}) {
    const s = new MachineSession(model, {});
    await s.initialise();
    if (disc) s.loadDisc(disc);
    return s;
}

export const cpu = (s) => s._machine.processor;

export async function shot(s, path) {
    writeFileSync(path, await s.screenshotActive({ scale: 1 }));
}

export async function typeKeys(s, text, framesAfter = 30) {
    await s.type(text);
    await s.runFrames(framesAfter);
}

// Boot the disc and answer the BASIC front end's questions: stroke play, 1 player, the default name, right
// handed, beginner, the first course (C on the original disc), colour, options OK. Returns once the game makes its
// first custom PLOT (the VDUV handler at `vduv`, &1A9F in C.CD), the start of hole 1's drawing.
export async function startHole1(s, { course = "C", vduv = 0x1a9f } = {}) {
    await s.autoboot();
    await s.runFrames(600);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250); // "I'LL CALL YOU JOHN"
    for (const k of ["R", "1", course, "C", "Y"]) await typeKeys(s, k);
    await s.runUntilAddress(vduv, 120);
}

// A hash of the view's screen memory (&4400-&7FFF).
export function screenHash(s) {
    let h = 0;
    for (const b of s.readMemory(0x4400, 0x3c00)) h = (h * 31 + b) | 0;
    return h;
}

// Run until the screen has been unchanged for `quietSecs`; calls onChange() at each change. Returns the cycles from
// the start to the last change.
export async function runUntilQuiet(s, { quietSecs = 8, step = 5, onChange = () => {} } = {}) {
    const t0 = s.elapsedCycles;
    let prev = screenHash(s), quiet = 0, last = 0;
    while (quiet < quietSecs * 50) {
        await s.runFrames(step);
        const h = screenHash(s);
        if (h !== prev) { prev = h; quiet = 0; last = s.elapsedCycles - t0; onChange(); } else quiet += step;
    }
    return last;
}
