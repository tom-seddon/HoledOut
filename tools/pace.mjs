// The pace of the game's own loops, original or improved: ms a step of the club menu (L04BE) and of the aim (L2A89) with
// Z held, and of the ball's flight (L24B8), on hole 1 from the tee. These have to be paced on purpose where the drawing
// used to pace them (club_pace, and the aim's vsyncs), so run it after making anything faster.
// usage: node tools/pace.mjs orig|new b|swr1|swr2|master     (make check and make disc first)
import { openMachine, MACHINES, startHole1, symbols } from "./beeb.mjs";
const [which, machine] = process.argv.slice(2);
if (!["orig", "new"].includes(which) || !MACHINES[machine]) throw new Error("usage: pace.mjs orig|new b|swr1|swr2|master");
const improved = which === "new", master = machine === "master";
// the original runs C.CD on any B; the improved game C.CB wherever there is sideways RAM
const build = improved ? ({ b: "b", swr1: "master" })[machine] ?? "swr2" : master ? "master" : "b";
const dir = process.env.DIR || "build"; // where the improved build is
const L = symbols(`${improved ? dir : "build"}/${improved ? "asm" : "check"}/main/${build}/symbols.json`);
const s = await openMachine(machine, improved ? { disc: `${dir}/disc/holedout.ssd` } : {});
const Z = [1, 6], RET = [9, 4];
const at = { club: [], aim: [], flight: [] };
let menu = false;
s.onExecute((pc) => {
    if (pc === L.L04E8) menu = true; // the club menu's loop, polling RETURN
    else if (pc === L.L04BE) at.club.push(s.elapsedCycles);
    else if (pc === L.L2A89) at.aim.push(s.elapsedCycles);
    else if (pc === L.L24B8) at.flight.push(s.elapsedCycles);
});
await startHole1(s, { master: master || improved });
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
