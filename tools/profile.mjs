// Per-PC cycle profiler for jsbeeb. Game-code PCs (< &8000) are charged directly; ROM time outside interrupts is
// charged to the game PC that called into ROM (key 0x10000 + caller); interrupt time (from the IRQ/NMI entry to its
// RTI) goes to 0x20000 (IRQ) / 0x20001 (NMI).
import { cpu } from "./beeb.mjs";
export function startProfile(s, { irqEntry = 0xdc1c, nmiEntry = 0x0d00 } = {}) {
    const c = cpu(s);
    const prof = new Map();
    const add = (k, v) => prof.set(k, (prof.get(k) || 0) + v);
    let lastKey = -1, lastCyc = s.elapsedCycles, caller = 0, intS = -1, intKey = 0, intEnding = false;
    const stop = s.onExecute((pc) => {
        const now = s.elapsedCycles;
        if (lastKey >= 0) add(lastKey, now - lastCyc);
        lastCyc = now;
        if (intEnding) { intEnding = false; intS = -1; }
        if (intS < 0 && (pc === irqEntry || pc === nmiEntry)) { intS = c.s; intKey = pc === irqEntry ? 0x20000 : 0x20001; }
        if (intS >= 0) {
            lastKey = intKey;
            if (c.readmem(pc) === 0x40 && c.s === intS) intEnding = true;
            return;
        }
        if (pc < 0x8000) { caller = pc; lastKey = pc; }
        else lastKey = 0x10000 + caller;
    });
    return { prof, stop, snapshot: () => new Map(prof) };
}
