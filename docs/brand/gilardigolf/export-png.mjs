// Exportiert die SVGs als PNG (Aufruf aus dem Projektordner: node docs/brand/gilardigolf/export-png.mjs)
import sharp from "sharp";
import { readdirSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const dir = dirname(fileURLToPath(import.meta.url));
const svgDir = join(dir, "svg"), pngDir = join(dir, "png");
mkdirSync(pngDir, { recursive: true });
const icons = { "icon-favicon.svg": [16, 32, 48, 180, 512], "icon-app-schwarz.svg": [180, 512, 1024], "icon-schwarz.svg": [400, 1024], "icon-hell.svg": [400, 1024], "icon-rot.svg": [400, 1024] };
for (const f of readdirSync(svgDir).filter((n) => n.endsWith(".svg"))) {
  const base = f.replace(".svg", "");
  if (icons[f]) {
    for (const s of icons[f]) await sharp(join(svgDir, f), { density: 300 }).resize(s, s).png().toFile(join(pngDir, `${base}-${s}.png`));
  } else {
    await sharp(join(svgDir, f), { density: 300 }).resize({ width: 2400 }).png().toFile(join(pngDir, `${base}.png`));
  }
}
console.log("PNGs geschrieben nach", pngDir);
