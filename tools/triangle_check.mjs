// The renderer against the original game's on the same random triangles: each is drawn by L1A9F (VDUV's handler) in
// both, in a random colour, with and without outlines (L1A65), one after another on the same screen, and after each the
// screen and the span tables (&0E00 and &0F00, a row's first and last pixel; SPAN_MIN and SPAN_MAX, in C.CB's bank) must be the same. The points are the MOS's
// internal ones, in pixels from the bottom left: mostly on and around the screen, some far off it, a few as far as a
// point can be (8,000 pixels, as the green's outline is near the hole), with flat, upright and repeated points among them. Max rows 0 and 1 are left out (see L1A8F). The original is C.CD on a 32K B; the
// improved game's machine is one of beeb.mjs's MACHINES. SEED (env) starts the random numbers elsewhere. Prints the mean
// cycles of each. Exits 1 at the first difference. Needs make disc and make check first.
// usage: node tools/triangle_check.mjs [MACHINE [TRIANGLES [BUILD]]]     (default swr1, 2000, build)
import { BALL_SPEED, openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
import { readFileSync } from "node:fs";
// beeb.mjs's symbols() has the labels; these are assignments (zero page and the like), from the same file
const assigned = (path, name) => { for (const a of JSON.parse(readFileSync(path, "utf8")).assemblies) for (const sec of a.sections) { const v = sec.assignments?.[name]; if (v) return v.value; } };
const [which = "swr1", count = "2000", build = "build"] = process.argv.slice(2);
async function machine(name, disc, symPath, improved) {
    const L = { ...symbols(symPath), SPAN_MIN: assigned(symPath, "SPAN_MIN") ?? 0xe00 }, s = await openMachine(name, { disc });
    await s.autoboot();
    await s.runFrames(name === "master" ? 900 : 600);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250);
    for (const k of ["R", "1", ...(improved ? ["1", BALL_SPEED] : ["C"]), "C", "Y"]) await typeKeys(s, k);
    for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
    await s.runUntilAddress(L.L04E8, 200); // the club menu: hole 1 is drawn
    s.releaseAllKeys();
    s.writeMemory(0x3ba, [0x4c, 0xba, 0x03]); // where the calls return to: JMP to itself
    return { s, L, cycles: 0 };
}
const A = await machine("b", "orig/hfe/Holed_Out_FSD0121_1.hfe", "build/check/main/b/symbols.json", false);
const B = await machine(which, `${build}/disc/holedout.ssd`, `${build}/asm/main/${which === "b" ? "b" : "master"}/symbols.json`, true);
let seed = +(process.env.SEED || 1);
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed >>> 4) / 2 ** 28 * n); };
async function call(M, pc, a) {
    const { s } = M, c = cpu(s), sp = c.s;
    s.writeMemory(0x100 + sp, [0x03]);
    s.writeMemory(0x100 + ((sp - 1) & 0xff), [0xb9]);
    c.s = (sp - 2) & 0xff;
    c.a = a;
    c.p.c = false;
    c.p.i = true;
    c.pc = pc;
    const t = s.elapsedCycles;
    await s.runUntilAddress(0x3ba, 20);
    if (c.pc !== 0x3ba) throw new Error("a call didn't return");
    M.cycles += s.elapsedCycles - t;
}
function point(far) {
    const v = (n) => far > 1 ? rnd(16000) - 8000 : far ? rnd(2000) - 900 : rnd(5) ? rnd(n) : rnd(n * 2) - (n >> 1);
    return [v(256), v(240)];
}
const word = (v) => [v & 255, (v >> 8) & 255];
// start both from the same screen, the view's background from the improved game's
A.s.writeMemory(0x4400, B.s.readMemory(0x4400, 0x3c00));
for (let i = 0; i < +count; i++) {
    const r = rnd(24), far = r < 2 ? 1 : r < 3 ? 2 * rnd(2) + 1 : 0, p = [point(far && rnd(3) ? far : 0), point(far), point(far)];
    const small = rnd(3) === 0; // most of the game's are small
    if (small) for (const k of [1, 2]) p[k] = [p[0][0] + rnd(40) - 20, p[0][1] + rnd(40) - 20];
    const kind = rnd(10);
    if (kind === 0) p[1][1] = p[0][1];
    if (kind === 1) p[2][0] = p[1][0];
    if (kind === 2) p[2] = [...p[rnd(2)]];
    const colour = rnd(11) | (rnd(3) ? 0 : 0x80); // L3FF8 has 11 colours
    const bytes = { 0x314: p[0], 0x324: p[1], 0x320: p[2] };
    for (const M of [A, B]) {
        const cy = M.cycles;
        await call(M, M.L.L1A65, colour);
        M.cycles = cy;
        for (const [at, [x, y]] of Object.entries(bytes)) M.s.writeMemory(+at, [...word(x), ...word(y)]);
        await call(M, M.L.L1A9F, 0xf5);
    }
    const wrong = [];
    for (const [what, at, n, skip, name] of [["min", 0xe00, 256, 0, 0], ["max", 0xf00, 256, 2, 0x100], ["points", 0x314, 4, 0], ["points", 0x324, 4, 0], ["screen", 0x4400, 0x3c00, 0]]) {
        const a = A.s.readMemory(at, n), b = B.s.readMemory(name === undefined ? at : B.L.SPAN_MIN + name, n); // (C.CB's span tables are in its bank)
        for (let k = skip; k < n; k++) if (a[k] !== b[k]) { wrong.push(`${what} &${(at + k).toString(16)}: ${a[k]} in the original, ${b[k]}`); break; }
    }
    if (wrong.length) {
        console.log(`triangle ${i} ${JSON.stringify(p)} colour ${colour}: ${wrong.join("; ")}`);
        process.exit(1);
    }
}
console.log(`${count} triangles the same on ${which}; mean cycles: original ${(A.cycles / +count).toFixed(0)}, new ${(B.cycles / +count).toFixed(0)}`);
process.exit(0);
