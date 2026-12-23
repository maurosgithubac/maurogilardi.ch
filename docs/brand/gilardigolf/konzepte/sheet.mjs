import sharp from "sharp";
import { readdirSync } from "node:fs";
const dir = process.argv[2], out = process.argv[3];
const files = readdirSync(dir).filter(f => f.endsWith(".svg")).sort();
const cell = 420, cols = 5, rows = Math.ceil(files.length / cols);
const comps = [];
for (let i = 0; i < files.length; i++) {
  const buf = await sharp(`${dir}/${files[i]}`, { density: 150 }).resize(cell - 20, cell - 20, { fit: "contain", background: "#bdb8ae" }).png().toBuffer();
  comps.push({ input: buf, left: (i % cols) * cell + 10, top: Math.floor(i / cols) * cell + 10 });
}
await sharp({ create: { width: cols * cell, height: rows * cell, channels: 3, background: "#bdb8ae" } }).composite(comps).png().toFile(out);
console.log(files.join("\n"));
