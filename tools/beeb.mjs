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

// The address VDUV (&226) points at.
export const vduv = (s) => { const v = s.readMemory(0x226, 2); return v[0] | (v[1] << 8); };

// Run until the game's VDUV handler is called with A=&F5, a filled triangle: drawing has started. Works for any
// build, wherever the handler is.
export async function runUntilFill(s, maxFrames = 6000) {
    const c = cpu(s);
    let hit = false;
    const stop = s.onExecute((pc) => { if (!hit && pc < 0x8000 && pc === vduv(s) && c.a === 0xf5) hit = true; });
    try {
        for (let f = 0; f < maxFrames && !hit; f += 5) await s.runFrames(5);
    } finally { stop(); }
    if (!hit) throw new Error("runUntilFill: no filled triangle");
}

// Boot the disc and answer the BASIC front end's questions: stroke play, 1 player, the default name, right handed,
// beginner, then (on a Model B) the course, colour, options OK. On a Master the course is picked from the game's
// own menu instead (key 1 or 2). Returns once hole 1 starts drawing.
export async function startHole1(s, { master = false, course = master ? "1" : "C" } = {}) {
    await s.autoboot();
    await s.runFrames(master ? 900 : 600);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250); // "I'LL CALL YOU JOHN"
    for (const k of master ? ["R", "1", "C", "Y"] : ["R", "1", course, "C", "Y"]) await typeKeys(s, k);
    if (master) {
        for (let f = 0; vduv(s) >= 0x8000; f += 10) {
            if (f > 3000) throw new Error("startHole1: the game didn't start");
            await s.runFrames(10);
        }
        await s.runFrames(200); // the course menu
        await typeKeys(s, course);
    }
    await runUntilFill(s);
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
