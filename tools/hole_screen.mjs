// Play a disc to hole 1 and save the finished view: screen memory &4400-&7FFF as OUT.bin, a screenshot as OUT.png,
// and the drawing time. usage: node tools/hole_screen.mjs DISC OUT [master]
import { open, startHole1, runUntilQuiet, shot } from "./beeb.mjs";
import { writeFileSync } from "node:fs";
const [disc, out, which] = process.argv.slice(2);
const master = which === "master";
const s = await open({ model: master ? "Master" : "B-DFS1.2", disc });
await startHole1(s, { master });
const t = await runUntilQuiet(s);
writeFileSync(`${out}.bin`, Uint8Array.from(s.readMemory(0x4400, 0x3c00)));
await shot(s, `${out}.png`);
console.log(`${disc} (${master ? "Master" : "Model B"}): hole 1 drawn in ${(t / 2e6).toFixed(2)}s`);
