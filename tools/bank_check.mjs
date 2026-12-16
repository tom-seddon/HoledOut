// The front end's choice of sideways RAM banks (FNsw, src/boot.6502), and that the game plays with it: boots the
// improved game on machines with different banks of RAM, checks the banks C.CB has been given (code_bank and
// course_bank) and compares hole 1's tee view with the 32K B's, then puts each bank's contents to the test: the
// course must be in one and the renderer in the other. Besides jsbeeb's own machines, it makes a Model B with no ROM
// board, which ignores the top two bits of the bank number: each of its four sockets shows up in four banks, so one
// RAM chip must not be taken for two. Exits 1 if anything is wrong.
// usage: node tools/bank_check.mjs [BUILD]     (make disc first)
import { open, openMachine, typeKeys, vduv, symbols, cpu } from "./beeb.mjs";
const build = process.argv[2] || "build", disc = `${build}/disc/holedout.ssd`;

// sockets: the jsbeeb banks behind bank numbers 0-3 modulo 4
async function unexpanded(swram, sockets) {
    const s = await open({ disc, swram }), p = cpu(s), select = p.romSelect.bind(p);
    p.romSelect = (b) => select(b < 16 ? sockets[b & 3] : b);
    p.romSelect(p.romsel);
    return s;
}
// name, how to open it, the build's symbols, and the banks expected: code, course
const CASES = [
    ["b: no sideways RAM", () => openMachine("b", { disc }), "b"],
    ["swr1: RAM in bank 7", () => openMachine("swr1", { disc }), "master", 7, 7],
    ["swr2: RAM in banks 6 and 1", () => openMachine("swr2", { disc }), "swr2", 6, 1],
    ["master: RAM in banks 4-7", () => openMachine("master", { disc }), "swr2", 7, 6],
    ["RAM in banks 0-7", () => open({ disc }), "swr2", 7, 6],
    ["RAM in bank 0", () => open({ disc, swram: [0] }), "master", 0, 0],
    ["no ROM board, no RAM", () => unexpanded(false, [0, 1, 14, 15]), "b"],
    ["no ROM board, RAM in socket 12", () => unexpanded([7], [7, 0, 14, 15]), "master", 12, 12],
    ["no ROM board, RAM in sockets 12 and 13", () => unexpanded([7, 2], [7, 2, 14, 15]), "swr2", 13, 12],
];
let want = null, bad = 0;
for (const [name, make, which, code, course] of CASES) {
    const L = symbols(`${build}/asm/main/${which}/symbols.json`);
    const wrong = [];
    try {
        const s = await make();
        await s.autoboot();
        await s.runFrames(name.startsWith("master") ? 900 : 600);
        for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
        await s.runFrames(250);
        for (const k of ["R", "1", "C", "Y"]) await typeKeys(s, k);
        for (let f = 0; vduv(s) >= 0x8000; f += 10) {
            if (f > 3000) throw new Error("the game didn't start");
            await s.runFrames(10);
        }
        await s.runUntilAddress(L.poll, 60);
        const bp = s.addBreakpoint("execute", L.L2F0B);
        await typeKeys(s, "1", 0);
        s.removeBreakpoint(bp);
        if (cpu(s).pc !== L.L2F0B) await s.runUntilAddress(L.L2F0B, 60);
        s.writeMemory(0x68, [1, 0x5a, 0xc3, 0x80]); // the same random numbers on each
        await s.runUntilAddress(L.L04E8, 60);
        const got = which === "b" ? [] : [L.code_bank, L.course_bank].map((a) => s.readMemory(a, 1)[0]);
        if (code !== undefined && (got[0] !== code || got[1] !== course))
            wrong.push(`code in bank ${got[0]}, course in ${got[1]}: expected ${code}, ${course}`);
        const view = Buffer.from(s.readMemory(0x4400, 0x3c00));
        want ??= view;
        if (!view.equals(want)) wrong.push("hole 1's view differs from the first machine's");
        if (code !== undefined) {
            // hole 1 at &4100 is a copy of the course bank's first three pages; the renderer is at &B600 in the code's
            const p = cpu(s), was = p.romsel, at = (b, a, n) => { p.romSelect(b); return Buffer.from(s.readMemory(a, n)); };
            const rendererIn = (b) => at(b, L.bank_vduv, 3).equals(Buffer.from([0x20, L.L34ED & 255, L.L34ED >> 8]));
            if (!rendererIn(code)) wrong.push("no renderer in the code's bank");
            if (code !== course && rendererIn(course)) wrong.push("the renderer is in the course's bank too");
            // 1-bank-perf (L.load_hole) has no course in its one bank: hole 1's view, above, shows it came off the disc
            if (!(L.load_hole && code === course) && at(course, 0x8000, 0x300).every((b) => b === 0)) wrong.push("no course in the course's bank");
            p.romSelect(was);
        }
    } catch (e) { wrong.push(e.message); }
    console.log(`${name}: ${wrong.length ? `WRONG: ${wrong.join("; ")}` : code === undefined ? "C.CD" : `C.CB, code in ${code}, course in ${course}`}`);
    bad += wrong.length;
}
console.log(bad ? "the banks are WRONG" : "every machine has the right banks and the same view");
process.exit(bad ? 1 : 0);
