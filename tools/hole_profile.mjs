// Profile hole 1's drawing on a Model B: per-PC cycles from the first custom PLOT to the last change on screen.
// usage: node tools/hole_profile.mjs OUT.json [SHOT.png] [DISC]
import { open, startHole1, runUntilQuiet, shot } from "./beeb.mjs";
import { startProfile } from "./profile.mjs";
import { writeFileSync } from "node:fs";
const [out, png, disc] = process.argv.slice(2);
const s = await open(disc ? { disc } : {});
await startHole1(s);
const P = startProfile(s);
let atChange = P.snapshot();
const t = await runUntilQuiet(s, { onChange: () => (atChange = P.snapshot()) });
P.stop();
console.log(`draw time ${(t / 2e6).toFixed(2)}s`);
writeFileSync(out, JSON.stringify({ t, prof: [...atChange] }));
if (png) await shot(s, png);
