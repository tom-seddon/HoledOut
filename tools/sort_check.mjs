// The improved game's sort of the trees (L1F96: sort2 with two banks, sort_trees with one) against a stable sort by L3127/L3187, on random trees, 0 to 96 of
// them, many at equal distances. Exits 1 if any differs. usage: BUILD=swr2 (or swr1, master) DIR=build node tools/sort_check.mjs [SORTS]
import { openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
const N = +(process.argv[2] || 300), which = process.env.BUILD || "swr2", dir = process.env.DIR || "build";
const L = symbols(`${dir}/asm/main/${which === "swr1" ? "master" : "swr2"}/symbols.json`), s = await openMachine(which, { disc: `${dir}/disc/holedout.ssd` }), c = cpu(s);
await s.autoboot(); await s.runFrames(700);
for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
await s.runFrames(250);
for (const k of ["R", "1", "C", "Y"]) await typeKeys(s, k);
for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
await s.runUntilAddress(L.poll, 120); await typeKeys(s, "1", 0); await s.runUntilAddress(L.L04E8, 200);
let seed = +(process.env.SEED || 1), cycles = 0;
const rnd = (n) => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor((seed >>> 4) / 2 ** 28 * n); };
const at = [L.L3127, L.L3187, L.L31E7, L.L3247, L.L32A7, L.L3307];
for (let i = 0; i < N; i++) {
    const n = i % 97, few = rnd(3) ? 65536 : 1 + rnd(400), from = rnd(65536), trees = [];
    for (let k = 0; k < n; k++) { const d = (from + rnd(few)) & 0xffff; trees.push([d & 255, d >> 8, rnd(256), rnd(256), rnd(256), rnd(256)]); }
    trees.forEach((t, k) => t.forEach((v, j) => s.writeMemory(at[j] + 1 + k, [v])));
    s.writeMemory(0x3b, [n]);
    s.writeMemory(0x3c0, [0]); s.writeMemory(0x3e0, [0x4c, 0xe0, 0x03]);
    const sp = c.s; s.writeMemory(0x100 + sp, [0x03]); s.writeMemory(0x100 + ((sp - 1) & 255), [0xdf]); c.s = (sp - 2) & 255; c.p.i = true; c.pc = L.sort2 ?? L.sort_trees;
    const t = s.elapsedCycles; await s.runUntilAddress(0x3e0, 5);
    if (c.pc !== 0x3e0 || (n && (c.x !== n || c.y !== n))) throw new Error(`sort ${i} (${n} trees) ended at ${c.pc.toString(16)}, X ${c.x} Y ${c.y}`);
    cycles += s.elapsedCycles - t; c.s = sp;
    const want = trees.map((t, k) => [...t, k]).sort((a, b) => a[0] + a[1] * 256 - b[0] - b[1] * 256 || a[6] - b[6]);
    for (let k = 0; k < n; k++) for (let j = 0; j < 6; j++) if (s.readMemory(at[j] + 1 + k, 1)[0] !== want[k][j]) { console.log(`sort ${i}: ${n} trees, tree ${k + 1} value ${j} wrong`); process.exit(1); }
}
console.log(`${N} sorts right on ${which}; mean ${(cycles / N).toFixed(0)} cycles`);
process.exit(0);
