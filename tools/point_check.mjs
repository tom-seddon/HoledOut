// The improved game's point to the screen (L2007) against the original's: the view's direction, K and V and the point,
// random, mostly of the game's sizes, some not, many points a view and some at the last one's x and z. &40-&41 and &43-&44
// must be the same after each; the mean cycles of each are printed. Exits 1 if any differs. Needs make disc and make check.
// usage: BUILD=swr2 (or swr1, master, b) DIR=build node tools/point_check.mjs [POINTS]
import { BALL_SPEED, openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
import { readFileSync } from "node:fs";
// beeb.mjs's symbols() has the labels; these are assignments (zero page and the like), from the same file
const assigned = (path, name) => { for (const a of JSON.parse(readFileSync(path, "utf8")).assemblies) for (const sec of a.sections) { const v = sec.assignments?.[name]; if (v) return v.value; } };
const N = +(process.argv[2] || 5000), which = process.env.BUILD || "swr2", dir = process.env.DIR || "build";
async function machine(disc, symPath, improved, which) {
    const L = { ...symbols(symPath), view_v: assigned(symPath, "view_v") ?? 0x96 }, s = await openMachine(which, { disc });
    await s.autoboot(); await s.runFrames(700);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250);
    for (const k of ["R", "1", ...(improved ? ["1", BALL_SPEED] : ["C"]), "C", "Y"]) await typeKeys(s, k);
    for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
    await s.runUntilAddress(L.L04E8, 200);
    s.writeMemory(0x3c0, [0x4c, 0xc0, 0x03]);
    return { s, L, cycles: 0 };
}
const A = await machine("orig/hfe/Holed_Out_FSD0121_1.hfe", "build/check/main/b/symbols.json", false, "b");
const B = await machine(`${dir}/disc/holedout.ssd`, `${dir}/asm/main/${which === "b" ? "b" : "master"}/symbols.json`, true, which);
let seed = +(process.env.SEED || 1);
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed >>> 4) / 2 ** 28 * n); };
const le = (v, n) => { const out = []; for (let i = 0; i < n; i++) { out.push(v & 255); v >>= 8; } return out; };
const size = (bits) => { const v = rnd(2 ** (rnd(bits) + 1)); return rnd(2) ? v : -v; };
async function call(M, writes) {
    const { s, L } = M, c = cpu(s), sp = c.s;
    for (const [at, v] of writes) s.writeMemory(at === "view_v" ? L.view_v : at, v); // (V's place differs)
    s.writeMemory(0x100 + sp, [0x03]); s.writeMemory(0x100 + ((sp - 1) & 0xff), [0xbf]);
    c.s = (sp - 2) & 0xff; c.p.i = true; c.pc = L.L2007;
    const t = s.elapsedCycles;
    await s.runUntilAddress(0x3c0, 2);
    if (c.pc !== 0x3c0) throw new Error("a call didn't return");
    M.cycles += s.elapsedCycles - t; c.s = sp;
    return [...s.readMemory(0x40, 2), ...s.readMemory(0x43, 2)].join(",");
}
let view, x = 0, z = 0, bad = 0;
for (let i = 0; i < N; i++) {
    if (i % 12 === 0) {
        let S, C;
        const kind = rnd(10);
        if (kind < 4) [S, C] = [[256, 0], [-256, 0], [0, 256], [-256, 3]][rnd(4)];
        else if (kind < 9) { const a = rnd(6283) / 1000; S = Math.trunc(256 * Math.sin(a)); C = Math.trunc(256 * Math.cos(a)); }
        else { S = size(11); C = size(11); }
        const K = rnd(12) ? rnd(12000) : size(17), V = rnd(12) ? 10128 : size(17);
        view = [[4, le(S, 4)], [8, le(C, 4)], [0xc, le(-C, 4)], [0x400, le(K, 4)], ["view_v", le(V, 4)]];
    }
    if (rnd(3)) { x = rnd(15) ? size(13) : size(15); z = rnd(15) ? size(14) : size(15); }
    const h = rnd(15) ? -rnd(1500) : size(18);
    const w = [...view, [0x40, le(x, 2)], [0x43, le(z, 2)], [0x46, le(h, 3)]];
    const a = await call(A, w), b = await call(B, w);
    if (a !== b && bad++ < 5) console.log(`point ${i}: x ${x} z ${z} h ${h} view ${JSON.stringify(view)}: ${a} in the original, ${b}`);
}
console.log(`${N} points, ${bad} differ on ${which}; mean cycles: original ${(A.cycles / N).toFixed(0)}, new ${(B.cycles / N).toFixed(0)}`);
process.exit(bad ? 1 : 0);
