// What each of the two-bank build's speed-ups saves, as docs/plan.md's ledger has it: the time from a hole's set-up to its
// view from the tee (its load left out), over 7 holes a course, with every speed-up on, with each one off ("left out"), with
// only each one on ("alone") and with all off. One is turned off by pointing its JMP in the bank, or its place in the
// main code, back at the code it replaced, which is still there. The fill's old code is only in the one-bank build, so
// what it saves is the difference between that build's fill and this one's with the old trees, points and so on.
// usage: node tools/ledger.mjs [COURSE...]      COURSE as in the game's menu, default 1 4 6; a process for each
//        DIR=build: where the build is (make disc)
import { openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
import { readFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
const DIR = process.env.DIR || "build", HOLES = [1, 4, 7, 10, 13, 16, 18];

// A machine at the start of a round on the course, and time(changes): the mean seconds a view with those bytes changed
// before each hole, and the fill's share of it, for trees and for the rest.
async function open(which, course) {
    const path = `${DIR}/asm/main/${which === "swr1" ? "master" : "swr2"}/symbols.json`, L = symbols(path);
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
    let on = false, inTree = false, busy = false, from = 0, ret = 0, sp = 0, fill;
    s.onExecute((pc) => {
        if (!on) return;
        if (pc === L.L1E14) inTree = true;
        else if (pc === L.L1EBC) inTree = false;
        else if (pc === L.L1B68 && !busy) {
            const r = s.readMemory(0x101 + c.s, 2);
            ret = (r[0] | r[1] << 8) + 1; sp = (c.s + 2) & 255; from = s.elapsedCycles; busy = true;
        } else if (busy && pc === ret && c.s === sp) { busy = false; fill[inTree ? "trees" : "rest"] += s.elapsedCycles - from; }
    });
    const time = async (changes = []) => {
        let t = 0; fill = { trees: 0, rest: 0 }; on = true;
        for (const n of HOLES) {
            s.restore(at); inTree = busy = false;
            s.writeMemory(0x68, [n, 0x5a, 0xc3, 0x80]); // the random seed
            s.writeMemory(L.L2F09, [0x80 + 3 * (n - 1)]); s.writeMemory(L.M2EEA, [n - 1]); // the hole
            for (const [a, v] of changes) s.writeMemory(a, v);
            const t0 = s.elapsedCycles;
            await s.runFor(100); await s.runUntilAddress(L.L04E8, 60);
            t += s.elapsedCycles - t0;
        }
        on = false;
        const mean = (x) => x / HOLES.length / 2e6;
        return { view: mean(t), trees: mean(fill.trees), rest: mean(fill.rest) };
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
    const all = await time(), none = await time(without(() => true)), out = { on: all.view, off: none.view };
    for (const n of names) out[n] = [none.view - (await time(without((x) => x !== n))).view, (await time(off[n])).view - all.view];
    const now = await time(without((n) => n !== "text" && n !== "root")); // as one bank has them
    const one = await (await open("swr1", course)).time();
    out.one = one.view;
    out.fill = [one.trees + one.rest - now.trees - now.rest, null];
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
console.log(`s a view from the tee: all on ${mean((r) => r.on)}, all off ${mean((r) => r.off)}, one bank ${mean((r) => r.one)}`);
console.log("              alone  left out");
for (const n of Object.keys(R[0]).filter((n) => Array.isArray(R[0][n])).sort((a, b) => mean((r) => r[b][0]) - mean((r) => r[a][0])))
    console.log(`${n.padEnd(12)}  ${mean((r) => r[n][0])}   ${R[0][n][1] === null ? "not measured" : mean((r) => r[n][1])}`);
