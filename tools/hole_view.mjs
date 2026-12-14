// Any hole of any course drawn by the original game, from the tee, for checking tools/holemap.py's maps
// (docs/course_format.md says what was checked).
//
// usage: node tools/hole_view.mjs ORIGDIR COURSE HOLE OUT
//   ORIGDIR  the original discs' files (build/orig, from make orig)
//   COURSE   CONE, PINE, GLEN, EAGL, DUNE or OWLE
//   HOLE     1-18
//   OUT      writes OUT.png (the screen) and OUT.json (what the drawing code read)
//
// It plays the main disc on a Model B to Cone Links hole 1 (tools/beeb.mjs's startHole1), and the moment C.CD's
// OSFILE has loaded M.A to &4100 (&2F1B, after L2F0B's JSR OSFILE) puts the hole wanted there instead, so the game
// sets up and draws that hole as if it had loaded it. While it draws, it logs what the code reads: the tree count
// at L1F37 and each area's type and point count at L187A, and checks them against the file read the way
// docs/course_format.md describes. Exit status 1 if they differ.
import { open, startHole1, runUntilQuiet, shot } from "./beeb.mjs";
import { readFileSync, writeFileSync } from "node:fs";

const DISCS = { CONE: "main", PINE: "main", GLEN: "extra1", EAGL: "extra1", DUNE: "extra2", OWLE: "extra2" };
const [origdir, course, holeArg, out] = process.argv.slice(2);
const hole = +holeArg;
if (!DISCS[course] || !(hole >= 1 && hole <= 18)) throw new Error("usage: hole_view.mjs ORIGDIR COURSE HOLE OUT");
const file = readFileSync(`${origdir}/${DISCS[course]}/${course}${hole <= 9 ? 1 : 2}`);
const data = file.subarray(((hole - 1) % 9) * 0x300, ((hole - 1) % 9 + 1) * 0x300);

// The file as docs/course_format.md has it: a tree count, 4 bytes a tree; an area count, each area a type, a count
// n and n + 1 points of 4 bytes.
const expect = { trees: data[0], areas: [] };
let o = 1 + 4 * data[0];
for (let i = 0, na = data[o++]; i < na; i++) {
    expect.areas.push([data[o], data[o + 1]]);
    o += 2 + 4 * (data[o + 1] + 1);
}

const s = await open({ model: "B-DFS1.2" });
const c = s._machine.processor;
const seen = { trees: null, areas: [] };
let loaded = false;
const peek = (a) => s.readMemory(a, 1)[0];
const stop = s.onExecute((pc) => {
    if (pc === 0x2f1b && !loaded) {          // C.CD's hole load has just returned
        s.writeMemory(0x4100, data);
        loaded = true;
    } else if (loaded && pc === 0x1f37) {    // the trees: (&37) is their count
        const p = peek(0x37) | (peek(0x38) << 8);
        if (seen.trees === null) seen.trees = peek(p);
    } else if (loaded && pc === 0x187a) {    // the next area: (&37) its type, then its count
        const p = peek(0x37) | (peek(0x38) << 8);
        if (seen.areas.length < expect.areas.length) seen.areas.push([peek(p), peek(p + 1)]);
    }
});
await startHole1(s);
await runUntilQuiet(s);
stop();
await shot(s, `${out}.png`);
const same = JSON.stringify(seen) === JSON.stringify(expect);
writeFileSync(`${out}.json`, JSON.stringify({ course, hole, same, seen, expect }) + "\n");
const what = same ? "the same" : "something else";
console.log(`${course} ${hole}: ${expect.trees} trees, ${expect.areas.length} areas; the game read ${what}`);
if (!same) process.exit(1);
