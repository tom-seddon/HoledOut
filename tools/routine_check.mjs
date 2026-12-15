// One routine of the improved game against the original's on the same random inputs: the zero page, pages 2-7 and the
// registers it leaves (but for V, which nothing in the game tests) must be the same, and the mean cycles of each are
// printed. The divide with two banks (bank2.6502's div2) need only leave the same quotient (&50-&53) and &0328, as no caller
// uses the rest. For the maths routines, whose inputs are signed numbers at &50 up and &55 up: ENTRY=L2303 (the multiply,
// default) or L2259 (the divide, half the cases of the game's usual sizes, 3 bytes by 2). BUILD=b compares
// C.CD on a 32K B, BUILD=swr1 (default) or swr2 C.CB on a B with one or two banks of sideways RAM; the original is C.CD on a 32K B. Exits 1 if any
// case differs. Needs make disc and make check first.
// usage: ENTRY=L2259 node tools/routine_check.mjs [CASES]
import { openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
const N = +(process.argv[2] || 2000);
const ENTRY = process.env.ENTRY || "L2303";
async function machine(disc, symPath, improved, which) {
    const L = symbols(symPath);
    const s = await openMachine(which, { disc });
    await s.autoboot(); await s.runFrames(600);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250);
    for (const k of improved ? ["R", "1", "C", "Y"] : ["R", "1", "C", "C", "Y"]) await typeKeys(s, k);
    for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
    if (improved) { await s.runUntilAddress(L.poll, 120); await typeKeys(s, "1", 0); }
    await s.runUntilAddress(L.L04E8, 200);
    s.writeMemory(0x3c0, [0x4c, 0xc0, 0x03]);
    return { s, L, at: s.snapshot() };
}
const A = await machine("orig/hfe/Holed_Out_FSD0121_1.hfe", "build/check/main/b/symbols.json", false, "b");
const which = process.env.BUILD || "swr1";
const B = await machine(`${process.env.DIR || "build"}/disc/holedout.ssd`, `${process.env.DIR || "build"}/asm/main/${({ b: "b", swr1: "master" })[which] ?? "swr2"}/symbols.json`, true, which);
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed >>> 8; };
const num = (bytes) => { // a random size, then a random value of that size, either sign
    const bits = rnd() % (bytes * 8 + 1); let v = bits ? (rnd() % (2 ** Math.min(bits, 24))) * (bits > 24 ? 2 ** (bits - 24) : 1) + 2 ** (bits - 1) : 0;
    v = Math.floor(v) % 2 ** (bytes * 8 - 1); if (rnd() & 1) v = 2 ** (bytes * 8) - v; v %= 2 ** (bytes * 8);
    const out = []; for (let i = 0; i < bytes; i++) { out.push(v % 256); v = Math.floor(v / 256); } return out;
};
async function run(M, inp) {
    const { s } = M; s.restore(M.at);
    const c = cpu(s);
    s.writeMemory(0x50, inp.zp); s.writeMemory(0xa8, inp.a8); s.writeMemory(0x328, [inp.sign]);
    c.a = inp.a; c.x = inp.x; c.y = inp.y;
    const sp = c.s; s.writeMemory(0x100 + sp, [0x03]); s.writeMemory(0x100 + ((sp - 1) & 0xff), [0xbf]); c.s = (sp - 2) & 0xff;
    c.p.i = true; c.pc = M.L[ENTRY];
    const before = [...s.readMemory(0, 0x800)];
    const t0 = s.elapsedCycles;
    await s.runUntilAddress(0x3c0, 2);
    const after = s.readMemory(0, 0x800), ch = [];
    for (let i = 0; i < 0x800; i++) if ((i < 0x100 || i >= 0x200) && after[i] !== before[i]) ch.push(`${i.toString(16)}=${after[i]}`);
    return { quot: [...after.slice(0x50, 0x54), after[0x328]].join(","), mem: ch.join(","), reg: [c.a, c.x, c.y, c.p.asByte() & 0x83].join(","), cyc: s.elapsedCycles - t0 };
}
const quotient = ENTRY === "L2259" && ["swr2", "master"].includes(which);
const result = (r) => quotient ? r.quot : r.mem + r.reg;
let bad = 0, ca = 0, cb = 0;
for (let i = 0; i < N; i++) {
    const zp = []; for (let k = 0; k < 0x11; k++) zp.push(rnd() & 255);
    const bytes = ENTRY === "L2303" ? 3 : 4;
    const m1 = num(bytes), m2 = num(bytes);
    if (quotient && i & 1) for (const [m, n] of [[m1, 3], [m2, 2]]) { const v = num(n); for (let k = 0; k < 4; k++) m[k] = v[k] ?? (v[n - 1] & 0x80 ? 255 : 0); }
    for (let k = 0; k < bytes; k++) { zp[k] = m1[k]; zp[5 + k] = m2[k]; }
    const inp = { zp, a8: [rnd() & 255, rnd() & 255, rnd() & 255], sign: rnd() & 255, a: rnd() & 255, x: rnd() & 255, y: rnd() & 255 };
    const ra = await run(A, inp), rb = await run(B, inp);
    ca += ra.cyc; cb += rb.cyc;
    if (result(ra) !== result(rb)) { if (bad++ < 5) console.log("DIFF", JSON.stringify(inp), "\n orig", ra, "\n new ", rb); }
}
console.log(`${ENTRY}: ${N} cases, ${bad} differ; mean cycles original ${(ca / N).toFixed(0)}, new ${(cb / N).toFixed(0)}`);
process.exit(bad ? 1 : 0);
