// The improved game from jsbeeb's emulated Econet file server (a Level 3 server, FSEM2's, which starts from a pristine
// disc every run), for round.mjs's machines named NAME-net. netBoot opens the machine with Econet, selects the network
// filing system, logs on as SYST, saves every file of the disc image onto the server (DFS directories other than $
// become directories there: C.CB is C.CB), sets the boot option to *RUN (*OPT 4,2) and logs on again, which runs
// !BOOT as a network user's machine would. It returns once the front end asks its first question, as autoboot and
// beeb.mjs's start-up wait leave the disc's.
// The game's files are read from the .ssd itself (its DFS catalogue), so any disc image of the game will do.
import { openMachine } from "./beeb.mjs";
import { readFileSync } from "node:fs";

// The files of a single-sided DFS image: { name ("$.!BOOT"), load, exec, data }, with the load and exec addresses' top bits
export function ssdFiles(path) {
    const d = readFileSync(path), n = d[0x105] >> 3, out = [];
    for (let i = 1; i <= n; i++) {
        const nm = d.subarray(8 * i, 8 * i + 7).toString("latin1").trimEnd(), dir = String.fromCharCode(d[8 * i + 7] & 0x7f);
        const e = 0x100 + 8 * i, hi = d[e + 6];
        const load = d[e] | (d[e + 1] << 8) | (((hi >> 2) & 3) << 16), exec = d[e + 2] | (d[e + 3] << 8) | (((hi >> 6) & 3) << 16);
        const len = d[e + 4] | (d[e + 5] << 8) | (((hi >> 4) & 3) << 16), sector = d[e + 7] | ((hi & 3) << 8);
        const top = (v) => (v & 0x30000) === 0x30000 ? v | 0xfffc0000 : v; // &3xxxx is the I/O processor's, &FFFFxxxx
        out.push({ name: `${dir}.${nm}`, load: top(load) >>> 0, exec: top(exec) >>> 0, data: d.subarray(256 * sector, 256 * sector + len) });
    }
    return out;
}

const SCREEN_TEXT = (s) => s.drainOutput().screenText;
async function command(s, text, frames = 150) {
    await s.type(text + "\r");
    await s.runFrames(frames);
    return SCREEN_TEXT(s);
}

export async function netBoot(name, disc) {
    const log = console.log; // jsbeeb's server logs its start-up
    console.log = (...a) => { if (!/^(Filestore|Econet)/.test(String(a[0]))) log(...a); };
    const s = await openMachine(name, { disc: null, econet: true }), p = s._machine.processor;
    await s.runFrames(400);
    await command(s, "*NET", 50);
    await command(s, "*I AM SYST", 300);
    const files = ssdFiles(disc), dirs = [...new Set(files.map((f) => f.name[0]).filter((d) => d !== "$"))];
    for (const d of dirs) await command(s, `*CDIR ${d}`);
    const hex = (v) => v.toString(16).toUpperCase().padStart(8, "0");
    for (const f of files) {
        if (f.data.length > 0x5000) throw new Error(`${f.name}: too long for &3000-&7FFF`);
        for (let i = 0; i < f.data.length; i++) p.writemem(0x3000 + i, f.data[i]);
        const as = f.name.startsWith("$.") ? f.name.slice(2) : f.name;
        const out = await command(s, `*SAVE ${as} 3000 +${f.data.length.toString(16)} ${hex(f.exec)} ${hex(f.load)}`, 200);
        if (/rror|full|denied|locked/i.test(out)) throw new Error(`*SAVE ${as}: ${out.trim().split("\n").pop()}`);
    }
    await command(s, "*OPT 4,2", 100);
    await s.type("*I AM SYST\r");
    for (let f = 0; !/MATCH OR STROKE/.test(SCREEN_TEXT(s)); f += 50) {
        if (f > 3000) throw new Error("netBoot: the front end didn't start from the server");
        await s.runFrames(50);
    }
    await s.runFrames(200);
    return s;
}
