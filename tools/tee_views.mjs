// The view from the tee of every hole of one course: play the front end to the course, stop where the game loads
// hole 1, then for each hole put that state back, point the hole number at the hole and let it draw. Writes the
// screen (&4400-&7FFF) for hole n as OUTDIR/NN.bin, with a screenshot OUTDIR/NN.png, and prints each drawing time.
// SYMBOLS is the Baron symbol dump of the build on DISC (for L2F0B, L2F09 and, on a Master, M2EEA).
// COURSE is the course's key in the front end: its letter on a Model B, 1 or 2 on a Master.
// With SPAN_CHECK=1 in the environment, on a build that keeps a dirty range for the span tables (span_dirty_min and
// span_dirty_max), it also checks at every clear (L1A8F) that the rows outside the range are clear, and stops at the
// first that isn't. Rows 0 and 1 of the max table are left out: the clear clears them every time (see L1A8F).
// usage: node tools/tee_views.mjs DISC SYMBOLS b|master COURSE OUTDIR [FIRST [LAST]]
import { open, typeKeys, vduv, runUntilQuiet, shot, symbols } from "./beeb.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
const [disc, symPath, which, course, outDir, first = "1", last = "18"] = process.argv.slice(2);
const master = which === "master";
const L = symbols(symPath);
const s = await open({ model: master ? "Master" : "B-DFS1.2", disc });

// the front end: stroke play, 1 player, the default name, right handed, beginner, (Model B) the course, colour,
// options OK; on a Master the course comes from the game's own menu
await s.autoboot();
await s.runFrames(master ? 900 : 600);
for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
await s.runFrames(250);
for (const k of master ? ["R", "1", "C", "Y"] : ["R", "1", course, "C", "Y"]) await typeKeys(s, k);
if (master) {
    for (let f = 0; vduv(s) >= 0x8000; f += 10) {
        if (f > 3000) throw new Error("the game didn't start");
        await s.runFrames(10);
    }
    await s.runFrames(200);
    await typeKeys(s, course, 0);
}
// L2F0B loads the hole L2F09 says: a letter of "M.x" on a Model B (&41 is hole 1), the hole's page in sideways RAM on
// a Master (&80, 3 pages a hole, M2EEA its number from 0)
const hole1 = master ? 0x80 : 0x41;
for (let tries = 0; ; tries++) {
    if (tries > 20) throw new Error("never reached the load of hole 1");
    await s.runUntilAddress(L.L2F0B, 120);
    if (s.readMemory(L.L2F09, 1)[0] === hole1) break;
    await s.runFor(10);
}
if (process.env.SPAN_CHECK && L.span_dirty_all !== undefined) {
    // span_dirty_min and _max are zero page addresses, assignments rather than labels: read them from the code that
    // uses them, the clear's first instruction (LDX zp) and its CPX zp
    const lo = s.readMemory(L.L1A8F + 1, 1)[0];
    let clears = 0;
    s.onExecute((pc) => {
        if (pc !== L.L1A8F) return;
        clears++;
        const [dmin, dmax] = s.readMemory(lo, 2), mins = s.readMemory(0xe00, 256), maxs = s.readMemory(0xf00, 256);
        for (let r = 0; r < 256; r++)
            if ((r < dmin || r > dmax) && (mins[r] !== 0xff || (r > 1 && maxs[r] !== 0)))
                throw new Error(`span row ${r} not clear outside the dirty range ${dmin}-${dmax} (clear ${clears})`);
    });
}
const atLoad = s.snapshot();
mkdirSync(outDir, { recursive: true });
for (let n = +first; n <= +last; n++) {
    s.restore(atLoad);
    if (master) {
        s.writeMemory(L.L2F09, [0x80 + 3 * (n - 1)]);
        s.writeMemory(L.M2EEA, [n - 1]);
    } else s.writeMemory(L.L2F09, [0x40 + n]);
    const t = await runUntilQuiet(s, { quietSecs: 5 });
    const nn = String(n).padStart(2, "0");
    writeFileSync(`${outDir}/${nn}.bin`, Uint8Array.from(s.readMemory(0x4400, 0x3c00)));
    await shot(s, `${outDir}/${nn}.png`);
    console.log(`${outDir} hole ${n}: ${(t / 2e6).toFixed(2)}s`);
}
