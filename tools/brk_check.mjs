// Negative control for tools/beeb.mjs's BRK trap: an error from BASIC (a BRK in the MOS) must make the run throw.
// usage: node tools/brk_check.mjs   (exit 0 when the trap fired, on both a Model B and a Master)
import { open } from "./beeb.mjs";
let ok = true;
for (const model of ["B-DFS1.2", "Master"]) {
    const s = await open({ model, disc: null });
    await s.runFrames(150); // to the BASIC prompt
    await s.type("*NOSUCHCOMMAND\r");
    try {
        await s.runFrames(50);
        console.log(`${model}: no BRK reported - the trap is broken`); ok = false;
    } catch (e) {
        console.log(`${model}: ${e.message}`);
        if (!/^BRK at /.test(e.message)) ok = false;
    }
}
process.exit(ok ? 0 : 1);
