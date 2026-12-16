// What each of C.CB's speed-ups saves, as docs/plan.md's ledger has it: the time from a hole's set-up to its
// view from the tee (its load left out), over 7 holes a course, with every speed-up on, with each one off ("left out"), with
// only each one on ("alone") and with all off. One is turned off by pointing its JMP in the bank, or its place in the
// main code, back at the code it replaced, which is still there. The fill isn't measured: its old code
// went with the old 1-bank build (2026-12-16), and what it saved is in docs/plan.md.
// usage: node tools/ledger.mjs [COURSE...]      COURSE as in the game's menu, default 1 4 6; a process for each
//        DIR=build: where the build is (make disc)
import { openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
const DIR = process.env.DIR || "build", HOLES = [1, 4, 7, 10, 13, 16, 18];

// A machine at the start of a round on the course, and time(changes): the mean seconds a view with those bytes changed
// before each hole.
async function open(which, course) {
    const path = `${DIR}/asm/main/master/symbols.json`, L = symbols(path);
    for (const [, k, v] of readFileSync(path, "utf8").matchAll(/"(BANK_[A-Z]+)": \{"value": (\d+)/g)) L[k] = +v;
    const s = await openMachine(which, { disc: `${DIR}/disc/holedout.ssd` }), c = cpu(s);
    await s.autoboot(); await s.runFrames(700);
    for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
    await s.runFrames(250);
    for (const k of ["R", "1", "C", "Y"]) await typeKeys(s, k);
    for (let f = 0; vduv(s) >= 0x8000; f += 10) await s.runFrames(10);
    await s.runUntilAddress(L.poll, 60);
    const bp = s.addBreakpoint("execute", L.L2F0B);
    await typeKeys(s, course, 0); s.removeBreakpoint(bp);
    if (c.pc !== L.L2F0B) await s.runUntilAddress(L.L2F0B, 60);
    s.releaseAllKeys(); s.flushKeyboardBuffer();
    if (s.readMemory(L.BANK_JUMPS, 1)[0] !== 0x4c) throw new Error("the bank isn't paged in");
    const at = s.snapshot();
    const time = async (changes = []) => {
        let t = 0;
        for (const n of HOLES) {
            s.restore(at);
            s.writeMemory(0x68, [n, 0x5a, 0xc3, 0x80]); // the random seed
            s.writeMemory(L.L2F09, [0x80 + 3 * (n - 1)]); s.writeMemory(L.M2EEA, [n - 1]); // the hole
            for (const [a, v] of changes) s.writeMemory(a, v);
            const t0 = s.elapsedCycles;
            await s.runFor(100); await s.runUntilAddress(L.L04E8, 60);
            t += s.elapsedCycles - t0;
        }
        return t / HOLES.length / 2e6;
    };
    return { s, L, time };
}

async function measure(course) {
    const { s, L, time } = await open("swr2", course);
    const word = (v) => [v & 255, v >> 8], jmp = (slot, to) => [[slot + 1, word(to)]];
    const near = s.readMemory(L.span_edge, 40), k = [...near].findIndex((b, i) => b === 0x4c && (near[i + 1] | near[i + 2] << 8) === L.edge_clip);
    if (k < 0) throw new Error("span_edge's JMP to edge_clip has moved");
    const off = {
        points: jmp(L.BANK_POINT, L.point_main), trees: jmp(L.BANK_TREE, L.tree_main), edges: [[L.span_edge + k + 1, word(L.edge_out)]],
        divide: jmp(L.BANK_DIVIDE, L.div_bank), multiply: jmp(L.BANK_MULTIPLY, L.mul_main),
        text: [[L.put_char_place, [0xad, 0x6d, 0x03]], [L.put_char_define + 1, word(L.L053B)]], // as DRIVER has them
        clears: jmp(L.BANK_CLG, L.wrch_send), background: jmp(L.BANK_WASH, L.L19B6), sort: jmp(L.BANK_SORT, L.sort_trees),
        root: [[L.square_root, [0x38, 0x60]]], // SEC : RTS, left to the old one
    };
    const names = Object.keys(off), without = (which) => names.filter(which).flatMap((n) => off[n]);
    const all = await time(), none = await time(without(() => true)), out = { on: all, off: none };
    for (const n of names) out[n] = [none - await time(without((x) => x !== n)), await time(off[n]) - all];
    return out;
}

const args = process.argv.slice(2);
if (args[0] === "--one") {
    console.log(`RESULT ${JSON.stringify(await measure(args[1]))}`);
    process.exit(0);
}
const R = await Promise.all((args.length ? args : ["1", "4", "6"]).map((c) => new Promise((done, fail) =>
    execFile(process.execPath, [fileURLToPath(import.meta.url), "--one", c], { maxBuffer: 1 << 26 }, (e, stdout, stderr) => {
        const m = stdout.match(/^RESULT (.*)$/m);
        if (e || !m) fail(new Error(`course ${c}: ${stderr || e}`)); else done(JSON.parse(m[1]));
    }))));
const mean = (f) => (R.reduce((a, r) => a + f(r), 0) / R.length).toFixed(2);
console.log(`s a view from the tee: all on ${mean((r) => r.on)}, all off ${mean((r) => r.off)}`);
console.log("              alone  left out");
for (const n of Object.keys(R[0]).filter((n) => Array.isArray(R[0][n])).sort((a, b) => mean((r) => r[b][0]) - mean((r) => r[a][0])))
    console.log(`${n.padEnd(12)}  ${mean((r) => r[n][0])}   ${mean((r) => r[n][1])}`);
