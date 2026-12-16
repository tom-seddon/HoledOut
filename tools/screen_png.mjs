// A screen the checks saved (views.mjs, round.mjs: &4400-&7FFF, MODE 1, 24 rows) as a picture: recordings/ has the original's
// screens without screenshots, so this shows one. With OTHER.bin, the pixels where that differs are magenta.
// usage: node tools/screen_png.mjs IN.bin OUT.png [OTHER.bin]
import sharp from "sharp";
import { readFileSync } from "node:fs";
const [inPath, outPath, otherPath] = process.argv.slice(2);
if (!outPath) throw new Error("usage: screen_png.mjs IN.bin OUT.png [OTHER.bin]");
const W = 320, H = 192, COLOURS = [[0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 255, 255]], DIFFERS = [255, 0, 255];
const load = (path) => {
    const b = readFileSync(path);
    if (b.length !== W / 4 * H) throw new Error(`${path}: ${b.length} bytes, not a screen`);
    return b;
};
const pixel = (b, x, y) => {
    const v = b[(y >> 3) * 640 + (x >> 2) * 8 + (y & 7)] << (x & 3);
    return (v >> 6 & 2) | (v >> 3 & 1);
};
const a = load(inPath), other = otherPath && load(otherPath), out = Buffer.alloc(W * H * 3);
let differ = 0;
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = pixel(a, x, y), same = !other || p === pixel(other, x, y);
    if (!same) differ++;
    out.set(same ? COLOURS[p] : DIFFERS, (y * W + x) * 3);
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(W * 2, H * 2, { kernel: "nearest" }).png().toFile(outPath);
if (other) console.log(`${differ} pixels differ`);
