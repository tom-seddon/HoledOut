// The pace of the game's own loops, original or improved: ms a step of the club menu (L04BE) and of the aim (L2A89) with
// Z held, of the ball's flight (L24B8), on hole 1 from the tee, and of the messages that flash, LOST BALL (L0476) and HOLE IN
// ONE (L301E), each called by hand at the end. These have to be paced on purpose where the drawing used to pace them
// (club_pace, the aim's vsyncs, flash_message), so run it after making anything faster.
// The improved game's ball is at the speed the front end offers first (FLIGHT_FRAMES), or FRAMES (env) frames a step, 1-5.
// usage: node tools/pace.mjs orig|new b|swr1|swr2|master     (make check and make disc first)
import { cpu, openMachine, MACHINES, startHole1, symbols } from "./beeb.mjs";
const [which, machine] = process.argv.slice(2);
if (!["orig", "new"].includes(which) || !MACHINES[machine]) throw new Error("usage: pace.mjs orig|new b|swr1|swr2|master");
const improved = which === "new", master = machine === "master";
// the original runs C.CD on any B; the improved game C.CB wherever there is sideways RAM
const build = (improved ? machine !== "b" : master) ? "master" : "b";
const dir = process.env.DIR || "build"; // where the improved build is
const L = symbols(`${improved ? dir : "build"}/${improved ? "asm" : "check"}/main/${build}/symbols.json`);
const s = await openMachine(machine, improved ? { disc: `${dir}/disc/holedout.ssd` } : {});
const Z = [1, 6], RET = [9, 4];
const at = { club: [], aim: [], flight: [], flash: [] };
const BACK = 0x1a2; // free, between page 1's code and the stack: where the calls return to
let menu = false;
s.onExecute((pc) => {
    if (pc === L.L04E8) menu = true; // the club menu's loop, polling RETURN
    else if (pc === L.L04BE) at.club.push(s.elapsedCycles);
    else if (pc === L.L2A89) at.aim.push(s.elapsedCycles);
    else if (pc === L.L24B8) at.flight.push(s.elapsedCycles);
    else if (pc === L.L1116) at.flash.push(s.elapsedCycles); // a message printed
});
await startHole1(s, improved ? { course: "1" } : { master });
if (improved && process.env.FRAMES) s.writeMemory(L.flight_wait + 1, [+process.env.FRAMES - 1]);
for (let f = 0; !menu; f += 5) {
    if (f > 8000) throw new Error("no club menu");
    await s.runFrames(5);
}
await s.runFrames(50);
const clear = () => { for (const k in at) at[k] = []; };
const hold = async (k, frames) => { s.keyDownRaw(k); await s.runFrames(frames); s.keyUpRaw(k); };
function report(name, what) {
    const d = at[name].slice(1).map((t, i) => (t - at[name][i]) / 2000).sort((a, b) => a - b);
    if (!d.length) throw new Error(`${what}: no steps`);
    console.log(`${which} ${machine} ${what}: median ${d[d.length >> 1].toFixed(1)} ms a step ` +
        `(${d[0].toFixed(1)}-${d.at(-1).toFixed(1)}, ${d.length} steps)`);
}
clear();
await hold(Z, 250);
report("club", "club menu");
await s.runFrames(50);
await hold(RET, 20);
await s.runFrames(50);
clear();
await hold(Z, 100);
report("aim", "aim");
await s.runFrames(20);
await hold(RET, 5); // to the power meter, stopped part way up
await s.runFrames(55);
clear();
await hold(RET, 5);
await s.runFrames(700);
report("flight", "flight");
s.writeMemory(BACK, [0x4c, BACK & 255, BACK >> 8]); // JMP to itself
for (const [what, pc] of [["LOST BALL, a flash", L.L0476], ["HOLE IN ONE, a flash", L.L301E]]) {
    const c = cpu(s), sp = c.s;
    s.writeMemory(0x100 + sp - 1, [(BACK - 1) & 255, (BACK - 1) >> 8]);
    c.s = sp - 2;
    c.pc = pc;
    clear();
    await s.runUntilAddress(BACK, 20);
    report("flash", what);
}
