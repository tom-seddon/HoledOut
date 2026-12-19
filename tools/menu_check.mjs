// The course menu between rounds, on each of MACHINES: the files loaded for it (none on a 2-bank machine, which keeps it in
// the course's bank; else its own file), that it's whole and looks the same on every machine, and that a course chosen from it loads only
// when it isn't in the bank already. From hole 1 of a round of 9 on course 1: the round quit (CTRL+Q), course 1 again; the last
// hole's scores left (RETURN), course 4; quit again, to see that the menu is still there after another course, and course 6.
// The scores' key loop (L11E8) is entered straight from hole 1's club menu, so the card itself isn't drawn: make nine_check has whole rounds.
// usage: node tools/menu_check.mjs [BUILD [MACHINE...]]   (make menu_check)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { openMachine, symbols, cpu, typeKeys, HOLES_9, BALL_SPEED, shot } from "./beeb.mjs";

const [build = "build", ...some] = process.argv.slice(2);
const MACHINES = some.length ? some : ["b", "swr1", "swr2", "master"];
const CTRL = [1, 0], Q = [0, 1], RET = [9, 4];
const out = `${build}/menu`;
mkdirSync(out, { recursive: true });
const FILING = { 0xffce: "OSFIND", 0xffd1: "OSGBPB", 0xffd4: "OSBPUT", 0xffd7: "OSBGET", 0xffda: "OSARGS", 0xfff7: "OSCLI" };
const wanted = {}; // the first machine's screens
let bad = 0;
for (const which of MACHINES) {
    const asm = `${build}/asm/main/${which === "b" ? "b" : "master"}`, L = symbols(`${asm}/symbols.json`);
    const file = which === "b" ? "H.MENUB" : "H.MENUS", menu = readFileSync(`${asm}/${file}`);
    const twoBank = which === "swr2" || which === "master";
    const s = await openMachine(which, { disc: `${build}/disc/holedout.ssd` }), c = cpu(s);
    const wrong = [], check = (ok, what) => { if (!ok) wrong.push(what); };
    let files = [], sp = null;
    const string = (a) => { let r = ""; for (let b; (b = s.readMemory(a++, 1)[0]) > 32;) r += String.fromCharCode(b); return r; };
    const word = (a) => { const b = s.readMemory(a, 2); return b[0] | (b[1] << 8); };
    s.onExecute((pc) => {
        if (pc === 0xffdd) files.push(string(word(c.x | (c.y << 8))));
        else if (FILING[pc]) files.push(FILING[pc]);
        else if (pc === L.L1198) sp = c.s; // the game's outermost loop
        else if (pc === L.L2F0B) s.writeMemory(0x68, [1, 0x5a, 0xc3, 0x80]); // the same random numbers on each
    });
    const took = () => { const f = files.join(" "); files = []; return f; };
    const same = async (name, n) => {
        const screen = Buffer.from(s.readMemory(0x4400, 0x3c00));
        writeFileSync(`${out}/${which}-${n}-${name}.bin`, screen);
        await s.runFrames(2); // (a whole picture: the last one may have been half drawn)
        await shot(s, `${out}/${which}-${n}-${name}.png`);
        check(screen.equals(wanted[n + name] ??= screen), `${n}: the ${name}'s screen differs from ${MACHINES[0]}'s`);
    };
    try {
        await s.autoboot();
        await s.runFrames(which === "master" ? 900 : 600);
        for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
        await s.runFrames(250);
        for (const k of ["R", "1", "1", HOLES_9, BALL_SPEED, "C", "Y"]) await typeKeys(s, k);
        await s.runUntilAddress(L.L04E8, 60);
        let loaded = 1; // the course in the bank
        for (const [n, keys, key] of [[1, [CTRL, Q], 1], [2, [RET], 4], [3, [CTRL, Q], 6]]) {
            // to the scores' key loop, as if the last hole had just been scored
            c.s = sp;
            c.pc = L.L11E8;
            s.writeMemory(L.L2F09, [which === "b" ? 0x53 : 0xb6]);
            took();
            for (const k of keys) s.keyDownRaw(k);
            const t = s.elapsedCycles;
            await s.runUntilAddress(L.poll, 60);
            for (const k of keys) s.keyUpRaw(k);
            const ms = Math.round((s.elapsedCycles - t) / 2000), f = took();
            check(f === (twoBank ? "" : file), `${n}: the menu loaded ${f || "nothing"}`);
            check(Buffer.from(s.readMemory(L.menu, menu.length)).equals(menu), `${n}: the menu isn't ${file}`);
            await same("menu", n);
            await typeKeys(s, String(key), 0);
            await s.runUntilAddress(L.L04E8, 120);
            const g = took(), files = g.split(" ").filter(Boolean).length;
            const expect = !twoBank ? 1 : key === loaded ? 0 : 2;
            check(files === expect, `${n}: course ${key} loaded ${g || "nothing"}, not ${expect} files`);
            loaded = key;
            await same("view", n);
            console.log(`${which}: ${n}: the menu after ${ms} ms, loading ${f || "nothing"}; course ${key} loading ${g || "nothing"}`);
        }
    } catch (e) { wrong.push(e.message); }
    console.log(`${which}: ${wrong.length ? `WRONG: ${wrong.join("; ")}` : "right"}`);
    bad += wrong.length;
}
process.exit(bad ? 1 : 0);
