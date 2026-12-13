// Count what hole 1's drawing does on a Model B: calls of some routines, custom PLOT codes, triangle sizes.
// usage: node tools/draw_stats.mjs [DISC]
import { open, startHole1, runUntilQuiet, cpu } from "./beeb.mjs";
const s = await open(process.argv[2] ? { disc: process.argv[2] } : {});
await startHole1(s);
const c = cpu(s);
const watch = { 0x1a8f: "span clear", 0x1b68: "span fill", 0x1c50: "edge", 0x1c20: "edge pixel step", 0x1b74: "fill row",
    0x1ba2: "fill pixel", 0x19d2: "PLOT 4 (move)", 0x19f0: "PLOT &F5", 0x1990: "&1990 lines", 0x06e6: "&06E6 block",
    0xffee: "OSWRCH" };
const n = new Map(), codes = new Map(), fills = [];
const stop = s.onExecute((pc) => {
    if (pc in watch) n.set(pc, (n.get(pc) || 0) + 1);
    if (pc === 0x1a9f) codes.set(c.a, (codes.get(c.a) || 0) + 1);
    if (pc === 0x1b68) {
        let rows = 0, px = 0;
        for (let y = 0x20; y < 0x100; y++) {
            const l = c.readmem(0xe00 + y), r = c.readmem(0xf00 + y);
            if (l !== 0xff && r) { rows++; px += Math.max(0, r - l); }
        }
        fills.push({ rows, px });
    }
});
const t = await runUntilQuiet(s);
stop();
console.log(`draw time ${(t / 2e6).toFixed(2)}s`);
for (const [pc, name] of Object.entries(watch)) console.log(`${(+pc).toString(16).toUpperCase().padStart(4, "0")} ${name.padEnd(16)} ${n.get(+pc) || 0}`);
console.log("custom PLOT codes", [...codes].map(([k, v]) => `&${k.toString(16).toUpperCase()}:${v}`).join(" "));
const rows = fills.map((f) => f.rows).sort((a, b) => a - b);
console.log(`filled triangles ${rows.length}, median rows ${rows[rows.length >> 1]}, mean rows ${(rows.reduce((a, b) => a + b, 0) / rows.length).toFixed(1)}, pixels ${fills.reduce((a, f) => a + f.px, 0)}`);
