// The views of every hole of one course: from the tee, then after each of SHOTS shots (env, default 0). Plays the
// front end to the course and stops where the game loads hole 1; then for each hole puts that state back, points the
// hole number at the hole and lets it draw.
//
// A view is done when the game first polls RETURN in its club menu (L04E8+2), or on the green, where there is no club
// menu, in its aim loop (L2A99): it reaches these only once the view and the panel are drawn. The screen
// (&4400-&7FFF) is taken there, as OUTDIR/NN-S.bin for hole NN after S shots, with a screenshot NN-S.png a little
// later. Each view's time, from the hole's load or the shot's last key, is printed, with "green" for a view that ends
// in the aim loop. A view that doesn't come within 120 s is printed as "no view", with the screen saved as it is, and
// the hole's remaining shots are skipped.
//
// Shots are played by keys pressed and released from inside the game's key poll (L042E), on the poll of a given place
// in the code, never after a number of frames: the game then sees the same keys at the same point of its own loops
// whatever the drawing costs, so the original and an improved build play the same shots. Each shot keeps the club the
// game offers, aims (Z or X held for some turns of the aim loop) and stops the power at some turn of its loop; aim
// and power vary with the hole and the shot (see plan below). After holing out, RETURN at the scores (L11E8) goes on
// to the next hole, whose tee is then the view.
// The game's random numbers (L2D05, used by some shots and for the greens' slopes) come from a seed at &68-&6B that
// the BASIC front end sets from TIME, which differs from disc to disc: each hole starts from a fixed seed instead.
//
// SYMBOLS is the Baron symbol dump of the build on DISC. The machine is one of beeb.mjs's MACHINES: b (a Model B with
// 32K and DFS 1.2, no sideways RAM), swr1 or swr2 (the same with one or two banks of it) or master. COURSE is the course's key: for the original game, its
// letter in the front end on a Model B, or 1 or 2 in the game's menu on a Master; for the improved game (all six
// courses on one disc, chosen in the front end), 1 to 6.
// With SPAN_CHECK=1 in the environment, on a build that keeps a dirty range for the span tables (span_dirty_min and
// span_dirty_max), it also checks at every clear (L1A8F) that the rows outside the range are clear, and stops at the
// first that isn't. Rows 0 and 1 of the max table are left out: the clear clears them every time (see L1A8F). The
// tables are at SPAN_MIN (&0E00 in C.CD, in the bank in C.CB).
// usage: node tools/views.mjs DISC SYMBOLS b|swr1|swr2|master COURSE OUTDIR [FIRST [LAST]]
import { HOLES_18, BALL_SPEED, openMachine, typeKeys, vduv, shot, symbols, assigned, cpu } from "./beeb.mjs";
import { mkdirSync, writeFileSync } from "node:fs";
const [disc, symPath, which, course, outDir, first = "1", last = "18"] = process.argv.slice(2);
const SHOTS = +(process.env.SHOTS || 0);
const master = which === "master";
const L = symbols(symPath);
const s = await openMachine(which, { disc });
const c = cpu(s);
// the improved game has a course menu of its own (a file, H.MENUB or H.MENUS), for later rounds; C.CB (the Master's
// original, any machine with sideways RAM now) keeps the course in a bank
const improved = L.menu !== undefined, bank = L.M2EEA !== undefined;

// the front end: stroke play, 1 player, the default name, right handed, beginner, the course and the improved game's 18 holes and ball speed (but the original on a
// Master), colour, options OK; on a Master the original's course comes from the game's own menu
await s.autoboot();
await s.runFrames(master ? 900 : 600);
for (const k of ["S", "1", "\r"]) await typeKeys(s, k);
await s.runFrames(250);
const menu = master && !improved;
for (const k of menu ? ["R", "1", "C", "Y"] : ["R", "1", course, ...(improved ? [HOLES_18, BALL_SPEED] : []), "C", "Y"]) await typeKeys(s, k);
if (menu) {
    for (let f = 0; vduv(s) >= 0x8000; f += 10) {
        if (f > 3000) throw new Error("the game didn't start");
        await s.runFrames(10);
    }
    await s.runFrames(200);
    // The course key (and the RETURN type() adds). The hole may start to load before the typing is done: a breakpoint
    // stops it there, and the keys still to come are dropped.
    const bp = s.addBreakpoint("execute", L.L2F0B);
    await typeKeys(s, course, 0);
    s.removeBreakpoint(bp);
}
// L2F0B loads the hole L2F09 says: on a Model B (C.CD) a letter (&41 is hole 1: the original's file M.x, the improved
// game's hole in its course file), with sideways RAM (C.CB) the hole's page in the bank (&80, 3 pages a hole, M2EEA
// its number from 0)
const hole1 = bank ? 0x80 : 0x41;
for (let tries = 0; ; tries++) {
    if (tries > 20) throw new Error("never reached the load of hole 1");
    if (c.pc !== L.L2F0B) await s.runUntilAddress(L.L2F0B, 120);
    if (s.readMemory(L.L2F09, 1)[0] === hole1) break;
    await s.runFor(10);
}
// the same keyboard whenever the typing ended: no key held, none waiting
s.releaseAllKeys();
s.flushKeyboardBuffer();
if (process.env.SPAN_CHECK && L.span_dirty_all !== undefined) {
    // span_dirty_min and _max are zero page addresses, assignments rather than labels: read them from the code that
    // uses them, the clear's first instruction (LDX zp) and its CPX zp
    const lo = s.readMemory(L.L1A8F + 1, 1)[0];
    const spans = assigned(symPath, "SPAN_MIN") ?? 0xe00; // the mins, then the maxes a page on (C.CB's in its bank)
    let clears = 0;
    s.onExecute((pc) => {
        if (pc !== L.L1A8F) return;
        clears++;
        const [dmin, dmax] = s.readMemory(lo, 2), mins = s.readMemory(spans, 256), maxs = s.readMemory(spans + 0x100, 256);
        for (let r = 0; r < 256; r++)
            if ((r < dmin || r > dmax) && (mins[r] !== 0xff || (r > 1 && maxs[r] !== 0)))
                throw new Error(`span row ${r} not clear outside the dirty range ${dmin}-${dmax} (clear ${clears})`);
    });
}

// Where the game polls the keys that matter (L042E, called or jumped to from these places; INKEY numbers in X): the
// club menu's RETURN, the aim loop's first poll (RETURN, then ESCAPE, X and Z), the power loop's RETURN, L2C38, which
// waits for RETURN, X and Z to be let go, and the scores after holing out.
const CLUB = L.L04E8 + 2, AIM = L.L2A99, POWER = L.L2B35 + 7, RELEASE = L.L2C38, SCORES = L.L11E8;
const RET = [9, 4], Z = [1, 6], X = [2, 4]; // keyboard matrix: column, row
// Each shot: turns of the aim loop with Z (aim < 0) or X held, and the turn of the power loop to stop at (it rises for
// 62 turns, then falls). The first three shots are strong, to get on; later ones vary, and on the green they're putts.
// PLAN in the environment, a JSON list of { aim, power }, one per shot, replaces this.
const plan = (hole, k) => process.env.PLAN ? JSON.parse(process.env.PLAN)[k - 1] : k <= 3
    ? { aim: [0, -4, 6, -8, 3][(hole + 2 * k) % 5], power: [62, 58, 54, 50][(hole + k) % 4] }
    : { aim: [0, -6, 9, -15, 4, 12][(hole + 2 * k) % 6], power: [30, 40, 20, 50][(hole + k) % 4] };
const polls = new Map(); // the places polled since the last view, for the message when one never comes
// state: idle (flying, drawing), menu or green (a view is done, waiting for the next shot), shoot (RETURN in the club
// menu), aim, power, next (RETURN pressed at the scores)
let state = "idle", turns = 0, viewDone = false, screen = null, want = null;
const held = new Set();
const down = (k) => { s.keyDownRaw(k); held.add(k); };
const upAll = () => { for (const k of held) s.keyUpRaw(k); held.clear(); };
s.onExecute((pc) => {
    if (pc !== L.L042E) return;
    const sp = s.registers().s, r = s.readMemory(0x100 + ((sp + 1) & 0xff), 2);
    const site = ((r[0] | (r[1] << 8)) - 2) & 0xffff; // the JSR L042E (or JSR to a routine that jumps there)
    polls.set(`${site.toString(16)}/${c.x.toString(16)}`, state);
    if (state === "next" && site !== SCORES) {
        upAll(); // the game has left the scores
        state = "idle";
    }
    if (site === RELEASE) upAll();
    else if (site === SCORES && state === "idle") {
        down(RET);
        state = "next";
    } else if ((site === CLUB || site === AIM) && state === "idle") {
        viewDone = true;
        screen = s.readMemory(0x4400, 0x3c00);
        state = site === CLUB ? "menu" : "green";
        turns = 0;
    } else if (site === CLUB && state === "shoot") {
        down(RET);
        state = "aim";
        turns = 0;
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
// Run until the next view is done; returns the cycles taken, or undefined if there's none within 120 s.
async function nextView() {
    const t0 = s.elapsedCycles;
    viewDone = false;
    polls.clear();
    for (let f = 0; !viewDone; f += 5) {
        if (f > 50 * 120) {
            screen = s.readMemory(0x4400, 0x3c00);
            return undefined;
        }
        await s.runFrames(5);
    }
    return s.elapsedCycles - t0;
}

const atLoad = s.snapshot();
mkdirSync(outDir, { recursive: true });
for (let n = +first; n <= +last; n++) {
    s.restore(atLoad);
    upAll();
    state = "idle";
    s.writeMemory(0x68, [n, 0x5a, 0xc3, 0x80]);
    if (bank) {
        s.writeMemory(L.L2F09, [0x80 + 3 * (n - 1)]);
        s.writeMemory(L.M2EEA, [n - 1]);
    } else s.writeMemory(L.L2F09, [0x40 + n]);
    const nn = String(n).padStart(2, "0");
    for (let k = 0; k <= SHOTS; k++) {
        if (k > 0) {
            want = plan(n, k);
            state = state === "menu" ? "shoot" : "aim"; // on the green: no club menu, the aim loop straight away
        }
        const t = await nextView();
        const name = `${outDir}/${nn}-${k}`;
        writeFileSync(`${name}.bin`, Uint8Array.from(screen));
        await s.runFrames(2);
        await shot(s, `${name}.png`);
        if (t === undefined) {
            console.log(`${outDir} hole ${n} shot ${k}: no view; polled ${[...polls].join(" ")}`);
            break;
        }
        console.log(`${outDir} hole ${n} shot ${k}: ${(t / 2e6).toFixed(2)}s${state === "green" ? " green" : ""}`);
    }
}
