// Each club's distance, measured in the original game: docs/clubs.md's table comes from this.
//
// usage: node tools/club_distances.mjs > OUT.txt   (env: CLUBS, POWERS, SURFACE, TEE, TRIES, OUT; defaults below)
//   CLUBS    club numbers as the menu counts them (&20): 0-2 the 1, 3 and 5 woods, 3-11 the 1-9 irons, 12 the wedge,
//            13 the putter; default all
//   POWERS   power-loop turns at which RETURN is pressed, comma separated; default 62, the meter's 100% (it rises to
//            100% at turn 62, then falls)
//   SURFACE  the area type the ball lands on (7 fairway, 9 rough, 5 green...); default 7
//   TEE      the tee's distance from the cup, in yards; default 500. Within 25 yards (400 units, L2231-L2256) the
//            game counts the ball on the green (&31): no club menu, the putter (L04A6), and the shot rolls (L2458).
//   TRIES    shots of each club at each power, default 1: the first with the game's random numbers as they are, the
//            others each with its own seed (&68-&6B, L2D05's state), then the least, median and most. Only the putter
//            off the green needs it: rolling, it is bumped at random (L24A0-L24B5, 1 step in 5: L28FE turns it aside
//            at random, throws it up and halves its speed)
//   OUT      a JSON file of every shot's flight; default build/work/clubs.json
//
// The main disc on a Model B (C.CD; labels here are C.CD addresses) is played to Cone Links hole 1 (beeb.mjs's
// startHole1) and the hole replaced as C.CD's OSFILE returns (&2F1B) by a made-up one: the tee 500 yards from the cup,
// fairway round it, then SURFACE wide open to the green, one tree and the water far off. The wind is held at 0 (the
// drift L153B-L153E zeroed at L15A2, after L1578 sets it). From the club menu (its key poll at &04EA) the club is put
// in &20 and RETURN pressed, the aim left straight at the cup (RETURN at the aim loop's first poll, L2A99), and RETURN
// pressed at the POWERS'th turn of the power loop (&2B3C). Logged: the meter's % (&35 at L2B8F, after the 0-3 the
// game adds at random from 80% to 99%: 100% gets none), the flight (x, z at &49-&4C and the height &18/&19, at each
// step's L24B8), and where the ball stops (&49-&4C when the players are next ordered, L1198). Carry is the distance to
// the first step back at height 0 (the first bounce, L255C); total, to where it stops. The cup is taken away (L2897,
// which drops the ball in it or knocks it out, made CLC RTS: never in it), so a putt struck at it rolls on through.
import { open, startHole1, cpu } from "./beeb.mjs";
import { writeFileSync } from "node:fs";

const s16 = (v) => [v & 255, (v >> 8) & 255];
const TEE = Math.round(16 * +(process.env.TEE || 500));
function hole() {
    const b = new Uint8Array(0x300);
    let o = 0;
    const put = (...v) => { for (const x of v) b[o++] = x; };
    put(1, ...s16(3000), ...s16(-9000)); // one tree, far off
    const green = Array.from({ length: 12 }, (_, i) =>
        [Math.round(400 * Math.cos(i * Math.PI / 6)), Math.round(400 * Math.sin(i * Math.PI / 6))]);
    const areas = [
        [9, [[0, 0], [-3200, -3200], [3200, -3200], [3200, 9200], [-3200, 9200]]], // rough round it all
        [+(process.env.SURFACE || 7), [[0, 3000], [-2400, -2900], [2400, -2900], [2400, 7700], [-2400, 7700]]],
        [7, [[0, 8000], [-2400, 7700], [2400, 7700], [2400, 9100], [-2400, 9100]]], // fairway round the tee
        [5, [[0, 0], ...green]],
        [6, [[3000, -3000], [2900, -3100], [3100, -3100], [3100, -2900], [2900, -2900]]], // water, far off
    ];
    put(areas.length);
    for (const [t, pts] of areas) {
        put(t, pts.length - 1);
        for (const [x, z] of pts) put(...s16(x), ...s16(z));
    }
    o = 0x2e8; // the tee, the limits, &43F2, no slope, hole 1, par 5, 500 yards (BCD)
    put(...s16(0), ...s16(TEE), ...s16(-1800), ...s16(-1800), ...s16(1800), ...s16(0x1ee0), 0, 0, 0, 0, 1, 5, 0, 5);
    return b;
}

const s = await open({ model: "B-DFS1.2" });
const CLUB = 0x04ea, AIM = 0x2a99, POWER = 0x2b3c, RELEASE = 0x2c38, TURN = 0x119b, RET = [9, 4];
let state = "idle", turns = 0, want = null, rec = null, loaded = false;
const held = new Set();
const down = (k) => { s.keyDownRaw(k); held.add(k); };
const upAll = () => { for (const k of held) s.keyUpRaw(k); held.clear(); };
const rd = (a, n) => s.readMemory(a, n);
const sw = (m, i) => ((m[i] | (m[i + 1] << 8)) << 16) >> 16;
const pos = () => { const m = rd(0x49, 4); return [sw(m, 0), sw(m, 2)]; };
s.onExecute((pc) => {
    if (pc === 0x2f1b && !loaded) {
        s.writeMemory(0x4100, hole());
        s.writeMemory(0x2897, [0x18, 0x60]); // CLC RTS: no cup
        loaded = true;
        return;
    }
    if (pc === 0x15a2) { s.writeMemory(0x153b, [0, 0, 0, 0]); return; }
    if (pc === 0x2b8f && rec) { rec.pct = rd(0x35, 1)[0]; return; }
    if (pc === 0x24b8 && rec) { rec.flight.push([...pos(), sw(rd(0x18, 2), 0)]); return; }
    if (pc === TURN && rec && !rec.end) { rec.end = pos(); return; }
    if (pc !== 0x042e) return;
    const sp = s.registers().s, r = rd(0x100 + ((sp + 1) & 0xff), 2);
    const site = ((r[0] | (r[1] << 8)) - 2) & 0xffff; // where L042E, the key poll, was called from
    if (site === RELEASE) upAll();
    else if ((site === CLUB || site === AIM) && state === "idle") state = "menu"; // the aim first: on the green
    else if (site === CLUB && state === "shoot") { s.writeMemory(0x20, [want.club]); down(RET); state = "aim"; }
    else if (site === AIM && (state === "aim" || state === "shoot")) {
        rec.green = rd(0x31, 1)[0] !== 0;
        upAll(); down(RET); state = "power"; turns = 0;
    }
    else if (site === POWER && state === "power" && ++turns === want.power) { down(RET); state = "idle"; }
});
await startHole1(s);
for (let f = 0; state !== "menu"; f += 5) {
    if (f > 6000) throw new Error("no club menu");
    await s.runFrames(5);
}
const at = s.snapshot();
const irons = Array.from({ length: 9 }, (_, i) => `${i + 1} iron`);
const NAMES = ["1 wood", "3 wood", "5 wood", ...irons, "wedge", "putter"];
const clubs = (process.env.CLUBS || "0,1,2,3,4,5,6,7,8,9,10,11,12,13").split(",").map(Number);
const powers = (process.env.POWERS || "62").split(",").map(Number);
const tries = +(process.env.TRIES || 1);
let seed = 12345;
const random = () => (seed = (seed * 1103515245 + 12345) >>> 0) >>> 16;
const out = [];
for (const club of clubs) for (const power of powers) for (let t = 0; t < tries; t++) {
    s.restore(at);
    if (t) s.writeMemory(0x68, [random() & 255, random() & 255, random() & 255, random() | 1]);
    upAll();
    state = "shoot";
    want = { club, power };
    rec = { club: NAMES[club], power, flight: [], end: null };
    for (let f = 0; !rec.end; f += 5) {
        if (f > 6000) throw new Error(`club ${club} power ${power}: no end`);
        await s.runFrames(5);
    }
    const from = (x, z) => Math.hypot(x, z - TEE) / 16;
    const top = rec.flight.findIndex(([, , h]) => h > 0); // in the air
    const land = top < 0 ? -1 : rec.flight.findIndex(([, , h], i) => i > top && h <= 0);
    rec.carry = land < 0 ? null : from(...rec.flight[land]);
    rec.total = from(...rec.end);
    console.log(`${rec.club.padEnd(7)} turns ${power} meter ${rec.pct}%: carry ${rec.carry?.toFixed(1)} ` +
        `total ${rec.total.toFixed(1)} yards, stopped at ${rec.end}${rec.green ? ", on the green" : ""}`);
    out.push(rec);
    if (tries > 1 && t === tries - 1) {
        const these = out.slice(-tries);
        const line = (k) => {
            const v = these.map((r) => r[k] ?? 0).sort((a, b) => a - b);
            return [v[0], v[tries >> 1], v[tries - 1]].map((x) => x.toFixed(1)).join(" / ");
        };
        console.log(`${rec.club.padEnd(7)} turns ${power}, ${tries} tries, least / median / most: ` +
            `carry ${line("carry")}, total ${line("total")} yards`);
    }
}
writeFileSync(process.env.OUT || "build/work/clubs.json", JSON.stringify(out));
