// Headless jsbeeb helpers for Holed Out.
import { MachineSession } from "../node_modules/jsbeeb/src/machine-session.js";
import { readFileSync, writeFileSync } from "node:fs";

export const ORIGINAL_DISC = "orig/hfe/Holed_Out_FSD0121_1.hfe";

const hex = (v) => "&" + v.toString(16).toUpperCase().padStart(4, "0");

// Open a machine with a disc in drive 0. Unless trapBrk is false, a BRK anywhere (a crash, or an error such as Disc
// fault) makes the run that met it throw "BRK at &xxxx", so a crash can't pass as a result.
// swram: which of the model's sideways RAM banks it keeps. jsbeeb gives every DFS Model B banks 0-7 and the Master 4-7:
// true (the default) keeps them all, false none (the plain 32K B), and a list of bank numbers just those. The others
// then read as the empty sockets they would be (zeros) and ignore writes. tube: true fits the model's second processor
// (jsbeeb's MachineSession option). econet: fit Econet, with jsbeeb's emulated file server on the network (and on a Master
// its ANFS); tools/net.mjs puts the game there.
export async function open({ model = "B-DFS1.2", disc = ORIGINAL_DISC, trapBrk = true, swram = true, tube = false, econet = false } = {}) {
    const s = new MachineSession(model, { tube, econet });
    await s.initialise();
    if (swram !== true) {
        const p = s._machine.processor, keep = swram || [];
        for (const b of keep) if (!p.model.swram[b]) throw new Error(`${model} has no sideways RAM in bank ${b}`);
        p.model = Object.assign(Object.create(Object.getPrototypeOf(p.model)), p.model,
            { swram: p.model.swram.map((isRam, b) => isRam && keep.includes(b)) });
        p.romSelect(p.romsel);
    }
    if (disc) s.loadDisc(disc);
    if (trapBrk) installBrkTrap(s);
    return s;
}

// The machines the checks run on, by name: b, a Model B with 32K and no sideways RAM; swr1 and swr2, the same with one
// and two banks of it (swr2's aren't next to each other, so that nothing can depend on it); and master, a Master 128,
// which has four. The original game is played on b and master only: it's the same on a B whatever sideways RAM it has.
export const MACHINES = {
    b: { model: "B-DFS1.2", swram: false },
    swr1: { model: "B-DFS1.2", swram: [7] },
    swr2: { model: "B-DFS1.2", swram: [6, 1] },
    master: { model: "Master" },
};

// Open one of them, with open()'s other options.
export function openMachine(name, options = {}) {
    if (!MACHINES[name]) throw new Error(`no machine ${name}: one of ${Object.keys(MACHINES).join(", ")}`);
    return open({ ...MACHINES[name], ...options });
}

// After kieranhj/beeb-port-kit PR #8: the 6502 sends a BRK through the IRQ vector at &FFFE, and both MOSes start there
// with the same B flag test, STA &FC : PLA : PHA : AND #&10 : BNE brk, before the JMP (IRQ1V) a game can own. A
// breakpoint on the BNE's target catches every BRK; the BRK's own address is on the stack it pushed (P, then the
// address + 2). run* calls throw once it's hit.
function installBrkTrap(s) {
    const v = s.readMemory(0xfffe, 2), entry = v[0] | (v[1] << 8);
    const b = s.readMemory(entry, 8);
    if ([0x85, 0xfc, 0x68, 0x48, 0x29, 0x10, 0xd0].some((x, i) => b[i] !== x))
        throw new Error(`IRQ entry at ${hex(entry)} isn't the B flag test expected: find the BRK path by hand`);
    const path = entry + 8 + (b[7] < 0x80 ? b[7] : b[7] - 0x100);
    const id = s.addBreakpoint("execute", path);
    const check = () => {
        const hit = s.hitBreakpoint();
        if (hit && hit.id === id) {
            const sp = s.registers().s;
            const at = (k) => s.readMemory(0x100 + ((sp + k) & 0xff), 1)[0];
            throw new Error(`BRK at ${hex(((at(2) | (at(3) << 8)) - 2) & 0xffff)} (MOS BRK path ${hex(path)})`);
        }
    };
    for (const name of ["runFrames", "runFor", "runUntilAddress"]) {
        const run = s[name].bind(s);
        s[name] = async (...args) => {
            try { return await run(...args); } finally { check(); }
        };
    }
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

// The improved game's front end asks for a round of 18 holes or 9 after the course, by its first digit; the original has no such question.
export const HOLES_18 = "1", HOLES_9 = "9";
// Then it asks the ball's speed: the harness answers 5, the fastest, as the shots then
// take the least time (where the ball goes doesn't depend on it). The original has no such question.
export const BALL_SPEED = "5";

// Boot the disc and answer the BASIC front end's questions: stroke play, 1 player, the default name, right handed,
// beginner, then (on a Model B) the course, colour, options OK. On a Master the course is picked from the game's
// own menu instead (key 1 or 2). The improved game, on any machine: master false and course 1-6. Returns once hole 1 starts drawing.
export async function startHole1(s, { master = false, course = master ? "1" : "C" } = {}) {
    await s.autoboot();
    await s.runFrames(master ? 900 : 600);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250); // "I'LL CALL YOU JOHN"
    for (const k of master ? ["R", "1", "C", "Y"] : /^[1-6]$/.test(course) ? ["R", "1", course, HOLES_18, BALL_SPEED, "C", "Y"] : ["R", "1", course, "C", "Y"]) await typeKeys(s, k);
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

// Labels from a Baron symbol dump (--symbols), as { name: address }.
export function symbols(path) {
    const doc = JSON.parse(readFileSync(path, "utf8")), out = {};
    for (const asm of doc.assemblies)
        for (const sec of asm.sections) for (const [k, v] of Object.entries(sec.labels || {})) out[k] = v.value;
    return out;
}

// A name the source assigns (NAME = value) rather than a label, from the same symbols.json: a constant such as
// SPAN_MIN, or a zero page address. undefined if the build has none.
export function assigned(path, name) {
    for (const asm of JSON.parse(readFileSync(path, "utf8")).assemblies)
        for (const sec of asm.sections) { const v = sec.assignments?.[name]; if (v) return v.value; }
}
