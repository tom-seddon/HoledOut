// Hole 1's tee view in the improved game, profiled by phase: the hole's load (course key to the display on), the set-up
// before the first triangle, and the drawing up to the club menu. Each phase's time by routine: the nearest label below
// each PC, ROM time charged to its caller's label ("MOS from"), IRQ apart. MACHINE is one of
// beeb.mjs's (default b, a 32K B): its build's symbols go with it, and its bank's code is counted too. TOP=N lines a phase (default 14).
// usage: node tools/view_profile.mjs build/disc/holedout.ssd build/asm/main/b/symbols.json
//        node tools/view_profile.mjs build/disc/holedout.ssd build/asm/main/master/symbols.json swr1
import { openMachine, typeKeys, vduv, symbols } from "./beeb.mjs";
import { startProfile } from "./profile.mjs";
import { readFileSync } from "node:fs";
const [disc, symPath, machine = "b"] = process.argv.slice(2);
const L = symbols(symPath);
const raw = readFileSync(symPath, "utf8");
const labels = [...raw.matchAll(/"([A-Za-z_][A-Za-z0-9_]*)": \{"value": (\d+)/g)].map((m) => [m[1], +m[2]])
    .filter(([n, v]) => v >= 0x400 && (v < 0x8000 || v >= 0xa000 && v < 0xc000) && !/^[A-Z_0-9]+$/.test(n) || /^[LM][0-9A-F]{4}$/.test(n) || /^RUN_/.test(n)).sort((a, b) => a[1] - b[1]);
const runs = Math.min(0xa000, ...labels.filter(([n]) => /^RUN_/.test(n)).map(([, v]) => v)); // the code bank_init makes, below the bank's own (two banks)
const nameOf = (pc) => { let lo = 0, hi = labels.length - 1, r = "?"; while (lo <= hi) { const m = (lo + hi) >> 1; if (labels[m][1] <= pc) { r = labels[m][0]; lo = m + 1; } else hi = m - 1; } return r; };
const s = await openMachine(machine, { disc });
await s.autoboot();
await s.runFrames(machine === "master" ? 900 : 600);
for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
await s.runFrames(250);
for (const k of ["R", "1", "C", "Y"]) await typeKeys(s, k);
for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
await s.runUntilAddress(L.poll, 120);
let phase = "load", marks = {}, done = false;
const P = startProfile(s, { own: [runs, 0xc000] });
const per = { load: new Map(), setup: new Map(), draw: new Map() };
let last = new Map();
const cut = (to) => { const now = P.snapshot(); for (const [k, v] of now) { const d = v - (last.get(k) || 0); if (d) per[phase].set(k, (per[phase].get(k) || 0) + d); } last = now; marks[phase] = s.elapsedCycles; phase = to; };
const t0 = s.elapsedCycles;
const stop = s.onExecute((pc) => {
    if (phase === "load" && pc === L.span_dirty_all && s.readMemory(0xfe01, 1) !== null && marks.loadSeen) cut("setup");
    else if (phase === "setup" && pc === L.L1A9F) cut("draw");
    else if (phase === "draw" && pc === L.L04E8) { cut("end"); done = true; }
});
s.onExecute((pc) => { if (pc === L.load_done) marks.loadSeen = true; });
await typeKeys(s, "1", 0);
while (!done) await s.runFrames(10);
stop(); P.stop();
let prev = t0;
for (const ph of ["load", "setup", "draw"]) {
    const total = marks[ph] - prev; prev = marks[ph];
    const by = new Map();
    for (const [k, v] of per[ph]) { const key = k === 0x20000 ? "IRQ" : k === 0x20001 ? "NMI" : k >= 0x10000 ? `MOS from ${nameOf(k - 0x10000)}` : nameOf(k); by.set(key, (by.get(key) || 0) + v); }
    console.log(`== ${ph}: ${(total / 2e6).toFixed(2)} s`);
    for (const [k, v] of [...by].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 14))) console.log(`  ${(v / 2e6).toFixed(3).padStart(7)} ${(100 * v / total).toFixed(1).padStart(5)}%  ${k}`);
}
