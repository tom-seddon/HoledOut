// The ball's flight (L24B8's loop) against the original's: two lists of shots on hole 1, drives to putts that drop, played
// the same in both; the screen after every step, the number of steps and where the ball stops must be the same. And for
// both, the time of a step, and how many of the frames shown have the ball or its shadow missing: it's rubbed out and
// drawn again every step, and blinks if the beam passes it in between. The count has some false alarms, 11 or 12 in the full
// drive: the ball landing, over its shadow or on its own colour, where fewer pixels show. Run it after changing the flight or its pace
// (flight_wait). The improved game plays at FRAMES frames a step (env, default 1: the top speed, where a step has the least time).
// usage: node tools/flight_check.mjs b|swr1|swr2|master     (make check and make disc first); DIR (env, default build):
//        where the improved build is
import { cpu, openMachine, MACHINES, startHole1, symbols } from "./beeb.mjs";
const machine = process.argv[2], dir = process.env.DIR || "build";
if (!MACHINES[machine]) throw new Error(`usage: flight_check.mjs ${Object.keys(MACHINES).join("|")}`);
const RET = [9, 4], master = machine === "master";
// each shot's power, as turns of the power meter's loop before it's stopped
const LISTS = [[30, 45, 20, 38, 40, 30, 20, 30, 14, 25], [60, 60, 60, 50, 40, 30, 20]];

// The panel's power reading, left out: over 80% it has a random number in it, which goes by the turns of the aim's loop
const POWER_DIGITS = [21, 22].map((row) => row * 640 + 76 * 8);
function hash(s) {
    const b = s.readMemory(0x4400, 0x3c00);
    for (const at of POWER_DIGITS) b.fill(0, at, at + 16);
    return b.reduce((h, v) => (h * 31 + v) | 0, 0);
}

// The frames with something missing: each frame's pixels that aren't the commonest colour there over the flight are the
// ball and its shadow; a frame with under 3/4 of the most that its step shows is missing one.
function missing(frames) {
    const n = frames[0].pixels.length, background = new Uint32Array(n), most = new Map();
    for (let i = 0; i < n; i++) {
        const count = new Map();
        let best = 0;
        for (const { pixels } of frames) {
            const c = (count.get(pixels[i]) || 0) + 1;
            count.set(pixels[i], c);
            if (c > best) { best = c; background[i] = pixels[i]; }
        }
    }
    for (const f of frames) {
        f.drawn = f.pixels.reduce((c, v, i) => c + (v !== background[i]), 0);
        most.set(f.step, Math.max(most.get(f.step) || 0, f.drawn));
    }
    return frames.filter((f) => f.drawn < 0.75 * most.get(f.step)).length;
}

async function play(improved, powers) {
    const build = (improved ? machine !== "b" : master) ? "master" : "b";
    const L = symbols(`${improved ? dir : "build"}/${improved ? "asm" : "check"}/main/${build}/symbols.json`);
    const s = await openMachine(machine, improved ? { disc: `${dir}/disc/holedout.ssd` } : {});
    const turns = { menu: 0, aim: 0, meter: 0 }, shots = [], times = [];
    let steps = [], starts = [], frames = null;
    s.onExecute((pc) => {
        if (pc === L.L04E8) turns.menu++;
        else if (pc === L.L2A89) turns.aim++;
        else if (pc === L.L2B25) turns.meter++;
        else if (pc === L.L24B8) starts.push(s.elapsedCycles);
        else if (pc === L.L2530) steps.push(hash(s));
    });
    const until = async (done, what) => {
        for (let f = 0; !done(); f++) {
            if (f > 6000) throw new Error(`${improved ? "new" : "orig"} ${machine}: no ${what}`);
            await s.runFrames(1);
        }
    };
    const tap = async (n) => { s.keyDownRaw(RET); await s.runFrames(n); s.keyUpRaw(RET); };
    await startHole1(s, improved ? { course: "1" } : { master });
    if (improved) s.writeMemory(L.flight_wait + 1, [(+process.env.FRAMES || 1) - 1]);
    const video = cpu(s).video, paint = video.paint_ext;
    video.paint_ext = (...a) => {
        if (frames && starts.length) frames.push({ step: starts.length, pixels: Uint32Array.from(video.fb32) });
        return paint.apply(video, a);
    };
    let blinks = null;
    for (const power of powers) {
        turns.menu = turns.aim = 0; // the club menu, or on the green just the aim
        await until(() => turns.menu > 3 || turns.aim > 3, "menu or aim");
        if (turns.aim <= 3) { await tap(20); await until(() => turns.aim > 6, "aim"); }
        turns.meter = 0;
        await tap(8);
        await until(() => turns.meter >= power, "power meter");
        [steps, starts] = [[], []];
        if (!shots.length) frames = []; // the first shot's frames only: they take a lot of memory
        await tap(5);
        await until(() => starts.length, "flight");
        for (let n = -1; n !== steps.length;) { n = steps.length; await s.runFrames(15); }
        if (frames) {
            const shown = frames.filter((f) => f.step < starts.length);
            blinks = { missing: missing(shown), of: shown.length };
            frames = null;
        }
        starts.slice(1).forEach((t, i) => times.push((t - starts[i]) / 2000));
        shots.push({ steps, ball: s.readMemory(0x49, 4).join(" ") });
    }
    times.sort((a, b) => a - b);
    console.log(`${improved ? "new " : "orig"} ${machine}: ${times[times.length >> 1].toFixed(1)} ms a step, the longest ` +
        `${times.at(-1).toFixed(1)}; ball or shadow missing from ${blinks.missing} of ${blinks.of} frames`);
    return shots;
}

let bad = 0, total = 0;
for (const powers of LISTS) {
    const [orig, now] = await Promise.all([play(false, powers), play(true, powers)]);
    orig.forEach((o, i) => {
        const n = now[i], where = `shot ${i + 1} of ${powers.join(",")}`;
        if (o.ball !== n.ball) { bad++; console.log(`${where}: the ball stops at ${n.ball}, not ${o.ball}`); }
        if (o.steps.length !== n.steps.length) { bad++; console.log(`${where}: ${n.steps.length} steps, not ${o.steps.length}`); }
        const differ = o.steps.findIndex((h, k) => h !== n.steps[k]);
        if (differ >= 0) { bad++; console.log(`${where}: the screen differs from step ${differ + 1}`); }
        total += o.steps.length;
    });
}
console.log(bad ? `${machine}: ${bad} differences` : `${machine}: ${total} steps, the screens and where the ball stops the same`);
process.exit(bad ? 1 : 0);
