// A whole round of one course, played to its end: the front end answered with FRONT, then every hole in turn as the
// game goes (no states put back, unlike views.mjs), each player's shots played by keys from inside the game's key
// poll as views.mjs plays them (its plan for each player's first three shots of a hole, then shots chosen by trial,
// below), RETURN at each hole's scores. The screen is saved at every view (the club menu's or, on the green, the aim loop's first poll) as
// OUTDIR/NN-KK.bin, hole NN's view KK, and at each hole's scores as OUTDIR/NN-scores.bin, with a screenshot (.png)
// beside each. Two runs, the original game and the improved, can then be compared file for file (tools/round_check.sh).
// The round is over when the game asks L2F0B for the hole after 18 (C.CD: &53; C.CB: &80+54). Then the course menu
// comes back (the original's, L2F44, of its disc's two courses; the improved game's, of six), AGAIN (env, a menu key)
// chooses a course again and the next round's first view is saved as OUTDIR/again-01-00.bin. HOLES (env, default 18)
// ends the round sooner: at that hole's scores, L2F09 is set to the round's end.
// NINE (env; the improved game only) plays a round of 9 holes, these ones in this order (e.g. 2,3,5,8,11,12,14,15,18): it
// must ask for just those, then the round's end. The screens are still named for the holes' own numbers, and at each hole's
// scores the game's table of pars (L3B7F) must have those of the holes played, in order, and no more (and its scores, L1353, the same). AGAIN_FIRST (env) is the next round's first hole, if
// AGAIN is another course than the round's. tools/nine_check.sh uses it.
// Each hole starts from a fixed random seed, as in views.mjs (by hole number, set as L2F0B starts to load it).
//
// FRONT: the front end's answers before the course, comma separated, RET for RETURN (each RETURN ends a player's
// name, and the front end then pauses to show it): S,1,RET,R,1 is stroke play, one player (the default name), right
// handed, beginner; M,RET,R,1,RET,L,4 is match play (always two players), the second left handed and a professional.
// The rest is as views.mjs: the course (before C and Y: the original's on a Model B its letter, the improved game's 1 to 6;
// the original's on a Master the game's menu key, after), colour, options OK.
// The shots chosen by trial are written to OUTDIR/shots.json, by hole, player and shot. PLAN (env), a shots.json from
// another run (the original's), plays those shots instead of trying any.
// A machine named NAME-net (swr1-net, say) loads the game from jsbeeb's emulated Econet file server instead of the disc,
// DISC's files put there by tools/net.mjs: the improved game only, and C.CB only (a 32K B can't run it there).
// usage: node tools/round.mjs DISC SYMBOLS b|swr1|swr2|master[-net] COURSE FRONT OUTDIR
import { HOLES_9, HOLES_18, BALL_SPEED, openMachine, typeKeys, vduv, shot, symbols, cpu } from "./beeb.mjs";
import { netBoot } from "./net.mjs";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
const [disc, symPath, name, course, front, outDir] = process.argv.slice(2);
const net = name.endsWith("-net"), which = net ? name.slice(0, -4) : name;
const master = which === "master";
const L = symbols(symPath);
const s = net ? await netBoot(which, disc) : await openMachine(which, { disc });
const c = cpu(s);
const improved = L.menu !== undefined, bank = L.M2EEA !== undefined;
// the holes in the order they come, and how many of them are played
const NINE = process.env.NINE && process.env.NINE.split(",").map(Number);
const ORDER = NINE || Array.from({ length: 18 }, (_, i) => i + 1);
const HOLES = +(process.env.HOLES || ORDER.length);
const secs = (cy) => (cy / 2e6).toFixed(2);
mkdirSync(outDir, { recursive: true });

if (!net) {
    await s.autoboot();
    await s.runFrames(master ? 900 : 600);
}
for (const k of front.split(",")) {
    if (k === "RET") {
        await typeKeys(s, "\r");
        await s.runFrames(250);
    } else await typeKeys(s, k);
}
const menu = master && !improved;
for (const k of menu ? ["C", "Y"] : [course, ...(improved ? [NINE ? HOLES_9 : HOLES_18, BALL_SPEED] : []), "C", "Y"]) await typeKeys(s, k);
// The course key, from the game's menu, which comes after each round and starts the original's on a Master (and the RETURN type() adds, which the round's end takes from the keyboard buffer).
// With a fast menu the hole starts to load while it's being typed: the hook below sees it there.
let choosing = !menu; // whether the hook below takes L2F0B's loads: from the course key on (not the menu's own)
async function chooseCourse(key) {
    choosing = false;
    await s.runUntilAddress(improved ? L.poll : L.L2F44, 120); // the menu waiting for a key, once it has loaded
    choosing = true;
    await typeKeys(s, key, 0);
}

// L2F09 for hole n (1-18; 19 is the round's end)
const holeAt = (n) => (bank ? 0x80 + 3 * (n - 1) : 0x40 + n);
// TURN: L13C5 has just ordered the players by distance (L1198's BEQ, taken when every ball is holed), before the view
const TURN = L.L1198 + 3;
const CLUB = L.L04E8 + 2, AIM = L.L2A99, POWER = L.L2B35 + 7, RELEASE = L.L2C38, SCORES = L.L11E8;
const RET = [9, 4], Z = [1, 6], X = [2, 4];
// views.mjs's plan, k counting the player's shots in the hole
const plan = (hole, k) => k <= 3
    ? { aim: [0, -4, 6, -8, 3][(hole + 2 * k) % 5], power: [62, 58, 54, 50][(hole + k) % 4] }
    : { aim: [0, -6, 9, -15, 4, 12][(hole + 2 * k) % 6], power: [30, 40, 20, 50][(hole + k) % 4] };
const MAX_VIEWS = 80; // a hole's views before giving up

let shots = []; // each player's shots in this hole
let screen = null; // the screen at the last event
let clubLeft = 0; // club changes still to make in the club menu
let clubKey = null; // the club key held: its INKEY number until the menu polls it, then "seen"
let trialFor = null, trialD = null; // the player a trial is for, and its result once TURN is reached
let hole = 0, played = 0, views = 0, over = false, event = null, state = "idle", turns = 0, want = null, t0 = s.elapsedCycles;
const held = new Set();
const down = (k) => { s.keyDownRaw(k); held.add(k); };
const upAll = () => { for (const k of held) s.keyUpRaw(k); held.clear(); };
s.onExecute((pc) => {
    if (pc === L.L2F0B) {
        if (!choosing) return;
        const at = s.readMemory(L.L2F09, 1)[0];
        if (played < HOLES && at === holeAt(ORDER[played])) {
            hole = ORDER[played++];
            views = 0;
            s.writeMemory(0x68, [hole, 0x5a, 0xc3, 0x80]);
            t0 = s.elapsedCycles;
        } else if (at === holeAt(19)) over = true;
        return;
    }
    if (pc === TURN) {
        if (trialFor !== null && trialD === null) trialD = c.p.z ? -1 : distance(trialFor);
        return;
    }
    if (pc !== L.L042E) return;
    const sp = s.registers().s, r = s.readMemory(0x100 + ((sp + 1) & 0xff), 2);
    const site = ((r[0] | (r[1] << 8)) - 2) & 0xffff;
    if (clubKey === "seen") {
        upAll(); // the club menu has seen the key: let it go at the next poll
        clubKey = null;
    } else if (clubKey && c.x === clubKey) clubKey = "seen";
    // the scores' loop polls RETURN (L11E8), then CTRL and Q (quitting, L11F0)
    if (state === "next" && site !== SCORES && site !== L.L11F0 + 2 && site !== L.L11F0 + 9) {
        upAll();
        state = "idle";
    }
    if (site === RELEASE) upAll();
    else if (site === SCORES && state === "idle") {
        event = "scores";
        state = "scores";
        screen = Uint8Array.from(s.readMemory(0x4400, 0x3c00));
    } else if ((site === CLUB || site === AIM) && state === "idle") {
        event = site === CLUB ? "view" : "green";
        state = site === CLUB ? "menu" : "putt";
        // the screen as it is now: the run goes on to the end of its frames, and the aim marker flashes meanwhile
        screen = Uint8Array.from(s.readMemory(0x4400, 0x3c00));
    } else if (site === CLUB && state === "shoot") {
        // change club first if the shot says so (X the next club, Z the one before: each pressed at this poll and let go
        // once the menu has polled it), then RETURN
        if (clubKey) {
        } else if (clubLeft) {
            down(clubLeft < 0 ? Z : X);
            clubKey = clubLeft < 0 ? 0x9e : 0xbd; // its INKEY number, as the menu polls it (L04C6, L04D5)
            clubLeft -= Math.sign(clubLeft);
        } else {
            down(RET);
            state = "aim";
            turns = 0;
        }
    } else if (site === AIM && state === "aim") {
        if (turns++ < Math.abs(want.aim)) {
            if (!held.size) down(want.aim < 0 ? Z : X);
        } else {
            upAll();
            down(RET);
            state = "power";
            turns = 0;
        }
    } else if (site === POWER && state === "power") {
        if (++turns === want.power) {
            down(RET);
            state = "idle";
        }
    }
});
// the original's course on a Master, from the game's menu (the hook above has to see its first L2F0B)
if (menu) {
    for (let f = 0; vduv(s) >= 0x8000; f += 10) {
        if (f > 3000) throw new Error("the game didn't start");
        await s.runFrames(10);
    }
    await chooseCourse(course);
}
// Run until the next event (a view, the scores) or the round's end; returns false at the end.
async function next(limit = 300) {
    event = null;
    for (let f = 0; !event && !over; f += 5) {
        if (f > 50 * limit) throw new Error(`hole ${hole}: nothing after ${limit} s (state ${state})`);
        await s.runFrames(5);
    }
    return !over;
}
async function save(name) {
    writeFileSync(`${outDir}/${name}.bin`, screen);
    await s.runFrames(2);
    await shot(s, `${outDir}/${name}.png`);
}

// Each player's first three shots of a hole are views.mjs's strong ones (its plan, k counting that player's shots). After
// those, and on the green (where views.mjs's putts seldom hole out), a shot is chosen by trial: from the view, each
// candidate is played as far as the game's ordering of the players by distance (TURN, before the next view is drawn;
// or the next view, for a shot that doesn't get there, such as a lost ball played again) and the machine put back, and the one that holes out (the scores come next, or the player
// leaves the order of play, L1537) or else ends nearest the hole is played. Off the green, if the best of those gets
// less than a fifth nearer (stuck in trees, say), wider aims and other clubs are tried as well. A player's distance is the game's own (L1235 low, L1239 high,
// in the order of play L1537, worked out at the start of each turn). The trials are the same in every run, so the
// original and the improved game choose the same putts as long as they play the same.
const player = () => s.readMemory(L.L1220, 1)[0];
function distance(p) {
    if (event === "scores") return -1;
    const order = s.readMemory(L.L1537, 4), i = order.indexOf(p);
    if (i < 0) return -1;
    return s.readMemory(L.L1235 + i, 1)[0] | (s.readMemory(L.L1239 + i, 1)[0] << 8);
}
async function chooseShot(green) {
    const at = s.snapshot(), p = player(), tried = new Map();
    let best = null;
    const d0 = distance(p);
    const trial = async (aim, power, club = 0) => {
        const key = `${aim}/${power}/${club}`;
        if (power < 1 || power > 62 || tried.has(key)) return;
        s.restore(at);
        upAll();
        clubKey = null;
        want = { aim, power };
        clubLeft = club;
        state = green ? "aim" : "shoot";
        trialFor = p;
        trialD = null;
        event = null;
        for (let f = 0; trialD === null && !event; f += 5) {
            if (f > 50 * 300) throw new Error(`hole ${hole}: a trial didn't finish (state ${state})`);
            await s.runFrames(5);
        }
        trialFor = null;
        const d = trialD ?? distance(p);
        tried.set(key, d);
        if (!best || d < best.d) best = { aim, power, club, d };
    };
    // putts: power in 4s, then aim, then power in 1s; other shots, whose flight costs more: power in 8s, aim in 2s,
    // power in 2s
    const step = green ? 1 : 2;
    for (let power = 2 * step; power <= 62 && !(best && best.d < 0); power += 4 * step) await trial(0, power);
    for (const aim of [-1, 1, -2, 2, -3, 3]) if (best.d >= 0) await trial(aim * step, best.power);
    for (const dp of [-1, 1, -2, 2]) if (best.d >= 0) await trial(best.aim, best.power + dp * step);
    if (!green && best.d > 0.8 * d0) {
        for (const club of [1, 2, 3, -1, -2]) for (const power of [62, 40]) if (best.d >= 0) await trial(0, power, club);
        for (const aim of [-12, 12, -24, 24, -36, 36]) for (const power of [62, 40]) if (best.d >= 0) await trial(aim, power, best.club);
        for (const da of [-4, 4]) if (best.d >= 0) await trial(best.aim + da, best.power, best.club);
        for (const dp of [-4, 4]) if (best.d >= 0) await trial(best.aim, best.power + dp, best.club);
    }
    clubLeft = 0;
    s.restore(at);
    upAll();
    state = green ? "putt" : "menu";
    return best;
}

const pars = [];
const nn = (n) => String(n).padStart(2, "0");
const replay = process.env.PLAN ? JSON.parse(readFileSync(process.env.PLAN, "utf8")) : null, chosen = {};
while (await next()) {
    const name = `${nn(hole)}-${event === "scores" ? "scores" : nn(views)}`;
    console.log(`${outDir} hole ${hole} ${event === "scores" ? "scores" : `view ${views}`}: ${secs(s.elapsedCycles - t0)}s${event === "green" ? " green" : ""}`);
    await save(name);
    t0 = s.elapsedCycles;
    if (event === "scores") {
        shots = [];
        if (NINE) {
            pars.push(s.readMemory(0x43f9, 1)[0]);
            const t = [...s.readMemory(0x3a1, 18)]; // L3B7F, in the improved game
            if (t.some((p, i) => p !== (pars[i] || 0))) throw new Error(`hole ${hole}: the pars are ${t}, not ${pars}`);
            const strokes = [...s.readMemory(L.L1353, 72)], players = s.readMemory(0x81, 1)[0] + 1; // 4 bytes a hole, one a player
            if (strokes.some((n, i) => (n !== 0) !== (i >> 2 < played && (i & 3) < players))) throw new Error(`hole ${hole}: the scores are ${strokes}`);
        }
        if (played === HOLES && HOLES < ORDER.length) s.writeMemory(L.L2F09, [holeAt(19)]);
        down(RET);
        state = "next";
    } else {
        if (++views > MAX_VIEWS) throw new Error(`hole ${hole}: more than ${MAX_VIEWS} views`);
        const p = player(), k = (shots[p] = (shots[p] || 0) + 1);
        if (state === "putt" || k > 3) {
            const key = `${hole}/${p}/${k}`;
            const best = replay ? replay[key] : await chooseShot(state === "putt");
            if (!best) throw new Error(`hole ${hole}: no shot ${key} in ${process.env.PLAN}`);
            chosen[key] = best;
            console.log(`${outDir} hole ${hole} player ${p} shot ${k}: aim ${best.aim} power ${best.power}${best.club ? ` club ${best.club > 0 ? "+" : ""}${best.club}` : ""}, ${best.d < 0 ? "holed" : `to ${best.d}`}`);
            want = { aim: best.aim, power: best.power, club: best.club };
        } else want = plan(hole, k);
        clubLeft = want.club || 0;
        state = state === "menu" ? "shoot" : "aim";
    }
}
upAll();
state = "idle";
console.log(`${outDir} round over after hole ${hole}`);
writeFileSync(`${outDir}/shots.json`, JSON.stringify(chosen, null, 1) + "\n");
if (played !== HOLES) throw new Error(`the round ended after hole ${hole}, ${played} played`);
if (process.env.AGAIN) {
    over = false;
    played = 0;
    if (process.env.AGAIN_FIRST) ORDER[0] = +process.env.AGAIN_FIRST;
    await chooseCourse(process.env.AGAIN);
    t0 = s.elapsedCycles;
    await next();
    console.log(`${outDir} again: hole ${hole} view 0: ${secs(s.elapsedCycles - t0)}s`);
    await save(`again-${nn(hole)}-00`);
}
