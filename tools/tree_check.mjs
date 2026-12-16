// The improved game's trees (L1DBE: the seven layers and the trunk) against the original's: random ones, all sizes, on and
// off every side of the view, from either of the view's first rows, the screen the same after each. Exits 1 if any differs.
// Needs make disc and make check. usage: BUILD=swr2 (or swr1, master, b) DIR=build node tools/tree_check.mjs [TREES]
import { openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
const N = +(process.argv[2] || 1000), which = process.env.BUILD || "swr2", dir = process.env.DIR || "build";
async function machine(disc, symPath, improved, which) {
    const L = symbols(symPath), s = await openMachine(which, { disc });
    await s.autoboot(); await s.runFrames(700);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250);
    for (const k of improved ? ["R", "1", "C", "Y"] : ["R", "1", "C", "C", "Y"]) await typeKeys(s, k);
    for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
    if (improved) { await s.runUntilAddress(L.poll, 120); await typeKeys(s, "1", 0); }
    await s.runUntilAddress(L.L04E8, 200);
    return { s, L, cycles: 0 };
}
const A = await machine("orig/hfe/Holed_Out_FSD0121_1.hfe", "build/check/main/b/symbols.json", false, "b");
const B = await machine(`${dir}/disc/holedout.ssd`, `${dir}/asm/main/${{ b: "b", swr1: "master" }[which] ?? "swr2"}/symbols.json`, true, which);
const bank = which !== "b";
let seed = +(process.env.SEED || 1);
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed >>> 4) / 2 ** 28 * n); };
B.s.writeMemory(0x4400, A.s.readMemory(0x4400, 0x3c00));
for (let i = 0; i < N; i++) {
    const far = rnd(6) === 0;
    const x = far ? rnd(2400) - 1200 : rnd(1100) - 550, foot = far ? rnd(1600) - 900 : rnd(760) - 760;
    const height = rnd(3) ? 8 + rnd(160) : rnd(far ? 2000 : 900), origin = rnd(8) ? [512, 762] : [512 + rnd(40) - 20, 762 + rnd(40) - 20];
    const view = rnd(2) ? [0x44, 0, 0x40] : [0x4b, 0x80, 0x58];
    const lo = (v) => v & 255, hi = (v) => (v >> 8) & 255;
    for (const M of [A, B]) {
        const { s, L } = M, c = cpu(s);
        for (const [at, v] of [[L.L31E7, foot + height], [L.L3127, foot], [L.L32A7, x]]) { s.writeMemory(at + 1, [lo(v)]); s.writeMemory(at + 0x61, [hi(v)]); }
        s.writeMemory(0x30c, [lo(origin[0]), hi(origin[0]), lo(origin[1]), hi(origin[1])]);
        if (M === B && bank) s.writeMemory(L.view_row ?? 0xbff4, [view[2]]), s.writeMemory(0xbff2, view.slice(0, 2));
        else for (const k of [0, 1, 2]) s.writeMemory(L.L1B68 + 1 + 4 * k, [view[k]]);
        const sp = c.s; c.x = 1; c.p.i = false; c.pc = L.L1DBE;
        const t = s.elapsedCycles;
        await s.runUntilAddress(L.L1EBC, 20);
        if (c.pc !== L.L1EBC || c.s !== sp || c.x !== 1) throw new Error("a tree didn't finish");
        M.cycles += s.elapsedCycles - t;
    }
    const a = A.s.readMemory(0x4400, 0x3c00), b = B.s.readMemory(0x4400, 0x3c00);
    for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) {
        console.log(`tree ${i}: x ${x} foot ${foot} height ${height} origin ${origin} view ${view}: &${(0x4400 + k).toString(16)} is ${a[k]} in the original, ${b[k]}`);
        process.exit(1);
    }
}
console.log(`${N} trees the same on ${which}; mean cycles: original ${(A.cycles / N).toFixed(0)}, new ${(B.cycles / N).toFixed(0)}`);
process.exit(0);
