// Where the waiting goes, start to first hole and hole by hole: boots DISC on a Model B or a Master, answers the front
// end's questions, and prints the time of every OSCLI and OSFILE (with its return), then each hole's load.
//
// The front end: KEYS (comma separated, RET for RETURN) are typed one at each GET the BASIC makes; the first GET is
// "boot to first question". If MENU is given, it is pressed at the game's course menu, once the game has taken VDUV.
// Hole 1 is timed from the last key (or MENU) to its first filled triangle.
// Then each hole HOLES (e.g. 1-18) is loaded again from that state: the game's hole number (L2F09; M2EEA on a Master)
// is pointed at it, the machine idles for IDLE seconds (default 5, so the drive's motor has stopped, as in play) by
// waiting for vsyncs from a loop put in the stack page, then L2F0B runs; the time from L2F0B to its return is the load,
// and to the first filled triangle the setup as well.
// The machine: b (a Model B, 32K, no sideways RAM), swr1 or swr2 (one or two banks of it) or master. Which build runs
// (C.CD or C.CB, original or improved) comes from SYMBOLS.
// usage: node tools/loadtime.mjs DISC SYMBOLS b|swr1|swr2|master KEYS [MENU] [HOLES]
import { openMachine, cpu, vduv, typeKeys, symbols } from "./beeb.mjs";

const [disc, symPath, which, keyList, menu = "", holes = ""] = process.argv.slice(2);
const master = which === "master";
const IDLE = +(process.env.IDLE || 5);
const L = symbols(symPath);
const s = await openMachine(which, { disc });
const bank = L.M2EEA !== undefined; // C.CB: the course in a sideways RAM bank
const c = cpu(s);
const secs = (cy) => (cy / 2e6).toFixed(2);
const t = () => secs(s.elapsedCycles);
const str = (a) => {
    let r = "";
    for (let i = 0; i < 40; i++) {
        const b = s.readMemory(a + i, 1)[0];
        if (b === 13 || b === 0) break;
        r += String.fromCharCode(b);
    }
    return r;
};
const retAddr = () => {
    const sp = c.s, r = s.readMemory(0x100 + ((sp + 1) & 0xff), 2);
    return ((r[0] | (r[1] << 8)) + 1) & 0xffff;
};
const DIGITS = { 1: [0, 3], 2: [1, 3], 3: [1, 1], 4: [2, 1], 5: [3, 1], 6: [4, 3] }; // column, row
let gets = 0, fill = false, quiet = false;
const rets = new Map(); // return address -> what returns there
const log = (m) => { if (!quiet) console.log(`${t().padStart(8)}  ${m}`); };
s.onExecute((pc) => {
    if (pc === 0xfff7) log(`OSCLI ${str(c.x | (c.y << 8))}`);
    else if (pc === 0xffdd) {
        const b = c.x | (c.y << 8), n = s.readMemory(b, 2);
        log(`OSFILE A=${c.a} ${str(n[0] | (n[1] << 8))}`);
        rets.set(retAddr(), "OSFILE returned");
    } else if (pc === 0xffe0) {
        // a GET from BASIC (not the MOS's line input)
        const r = retAddr();
        if (r < 0xc000) gets++;
    } else if (rets.has(pc)) {
        log(rets.get(pc));
        rets.delete(pc);
    } else if (!fill && pc < 0x8000 && pc === vduv(s) && c.a === 0xf5) fill = true;
});
async function until(cond, what, maxFrames = 50 * 600) {
    for (let f = 0; !cond(); f++) {
        if (f > maxFrames) throw new Error(`timed out waiting for ${what}`);
        await s.runFrames(1);
    }
}

const t0 = s.elapsedCycles;
await s.autoboot();
const keys = keyList.split(",").map((k) => (k === "RET" ? "\r" : k));
let first = null, last = 0;
for (const k of keys) {
    const g = gets;
    await until(() => gets > g, `a GET for ${JSON.stringify(k)}`);
    if (first === null) first = s.elapsedCycles - t0;
    log(`GET: key ${JSON.stringify(k)}`);
    await typeKeys(s, k, 2);
    last = s.elapsedCycles;
}
if (menu) {
    await until(() => vduv(s) < 0x8000, "the game");
    log("the game has started");
    // the menu waits in its key poll: L2F44 in the original, poll in the improved game's menu file
    await s.runUntilAddress(L.poll ?? L.L2F44, 60);
    log(`course menu: key ${menu}`);
    // held until the load is reached, below, not typed: typing runs on past it, as the improved menu goes straight on
    s.keyDownRaw(DIGITS[menu]);
    last = s.elapsedCycles;
}
// the load of hole 1: L2F0B with the hole number at hole 1 (C.CD: a letter, &41; C.CB: the hole's page in sideways
// RAM, &80)
const hole1 = bank ? 0x80 : 0x41;
for (let tries = 0; ; tries++) {
    if (tries > 20) throw new Error("never reached the load of hole 1");
    await s.runUntilAddress(L.L2F0B, 120);
    if (s.readMemory(L.L2F09, 1)[0] === hole1) break;
    await s.runFor(10);
}
if (menu) s.keyUpRaw(DIGITS[menu]);
const base = s.snapshot(), back = retAddr();
await until(() => fill, "hole 1's first triangle");
log("hole 1: first filled triangle");
const start = s.elapsedCycles - last;
console.log(`\nboot to first question ${secs(first)} s; last answer to hole 1's first triangle ${secs(start)} s`);

if (holes) {
    // From the state at hole 1's load: point the hole number at hole h, idle IDLE seconds (vsyncs, from a loop put at
    // IDLER, in the stack page between plot_wrch (the improved game's, to &019F) and the lowest the stack goes, &01C0),
    // then JMP L2F0B, which returns where the game called it from.
    const [h0, h1 = h0] = holes.split("-").map(Number);
    quiet = true;
    const IDLER = 0x1a0;
    // IDLER: LDX #n : loop: TXA : PHA : LDA #&13 : JSR OSBYTE : PLA : TAX : DEX : BNE loop : JMP L2F0B
    const n = Math.min(255, Math.round(IDLE * 50));
    const code = [0xa2, n, 0x8a, 0x48, 0xa9, 0x13, 0x20, 0xf4, 0xff, 0x68, 0xaa, 0xca, 0xd0, 0xf4,
        0x4c, L.L2F0B & 0xff, L.L2F0B >> 8];
    console.log(`\nhole  load s  to first triangle s   (each after ${IDLE} s idle)`);
    for (let h = h0; h <= h1; h++) {
        s.restore(base);
        if (bank) {
            s.writeMemory(L.L2F09, [0x80 + 3 * (h - 1)]);
            s.writeMemory(L.M2EEA, [h - 1]);
        } else s.writeMemory(L.L2F09, [0x40 + h]);
        s.writeMemory(IDLER, code);
        c.pc = IDLER;
        let entered = 0, returned = 0;
        fill = false;
        const stop = s.onExecute((pc) => {
            if (pc === L.L2F0B && !entered) entered = s.elapsedCycles;
            else if (pc === back && entered && !returned) returned = s.elapsedCycles;
        });
        await until(() => returned, `hole ${h}'s load`, 50 * 60);
        await until(() => fill, `hole ${h}'s first triangle`, 50 * 60);
        stop();
        console.log(`${String(h).padStart(4)}  ${secs(returned - entered).padStart(6)}  ${secs(s.elapsedCycles - entered).padStart(19)}`);
    }
}
