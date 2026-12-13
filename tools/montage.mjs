// montage.mjs OUT.png COLS SCALE file...
import sharp from "sharp";
const [out, cols, scale, ...files] = process.argv.slice(2);
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const w = Math.round(metas[0].width * scale), h = Math.round(metas[0].height * scale);
const c = +cols, rows = Math.ceil(files.length / c);
const comps = await Promise.all(files.map(async (f, i) => ({
    input: await sharp(f).resize(w, h).toBuffer(), left: (i % c) * w, top: Math.floor(i / c) * h })));
await sharp({ create: { width: w * c, height: h * rows, channels: 3, background: "#444" } }).composite(comps).png().toFile(out);
