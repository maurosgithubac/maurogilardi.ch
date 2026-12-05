import chromium from "@sparticuz/chromium";
import { readFile } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { FORMAT_SIZE, storyCss } from "@/components/admin/story/story-slides";

const PUBLIC = path.join(process.cwd(), "public");

/** Galerie-Bild aus /public lesen, verkleinern und als data:-URL liefern. Andere Pfade werden entfernt. */
async function embedSrc(src: string): Promise<string> {
  if (src.startsWith("data:image/")) return src;
  const rel = decodeURIComponent(src.replace(/&amp;/g, "&").split("?")[0]).replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
  const abs = path.join(PUBLIC, rel);
  if (!abs.startsWith(path.join(PUBLIC, "brand-assets"))) return "";
  try {
    const buf = await sharp(await readFile(abs)).rotate().resize({ width: 1800, height: 2400, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 86 }).toBuffer();
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return "";
  }
}

async function fontData(file: string) {
  return `data:font/ttf;base64,${(await readFile(path.join(PUBLIC, "brand-assets", "fonts", file))).toString("base64")}`;
}

/**
 * Eine Seite als PNG (Story 1080×1920 oder Feed 1080×1350). Die Seite kommt als HTML aus der Live-Vorschau (gleiche Komponente),
 * Bilder werden eingebettet, jede Netzwerkanfrage im Render-Browser wird blockiert.
 */
export async function renderStoryPng(pageHtml: string): Promise<Buffer> {
  // Skripte und Event-Handler entfernen; nur Markup mit Klassen und Inline-Styles bleibt
  let body = pageHtml.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son[a-z]+="[^"]*"/gi, "");
  const srcs = [...new Set([...body.matchAll(/<img[^>]*?src="([^"]+)"/g)].map((m) => m[1]))];
  for (const src of srcs) body = body.split(`src="${src}"`).join(`src="${await embedSrc(src)}"`);
  const css = storyCss(await fontData("PlayfairDisplay-Regular.ttf"), await fontData("PlayfairDisplay-Bold.ttf"));
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#121314}${css}.st-seg{visibility:hidden}</style></head><body>${body}</body></html>`;

  const localChrome = process.env.INVOICE_CHROME_PATH?.trim();
  const browser = await puppeteer.launch({
    args: localChrome ? [] : chromium.args,
    executablePath: localChrome || (await chromium.executablePath()),
    headless: true,
  });
  try {
    const tab = await browser.newPage();
    await tab.setJavaScriptEnabled(false);
    await tab.setRequestInterception(true);
    tab.on("request", (req) => (req.url().startsWith("data:") || req.url() === "about:blank" ? req.continue() : req.abort()));
    const size = /^<div class="st [^"]*is-feed/.test(pageHtml) ? FORMAT_SIZE.feed : FORMAT_SIZE.story;
    await tab.setViewport({ width: size.w, height: size.h, deviceScaleFactor: 1 });
    await tab.setContent(html, { waitUntil: "load" });
    await new Promise((r) => setTimeout(r, 150));
    const png = await tab.screenshot({ type: "png", clip: { x: 0, y: 0, width: size.w, height: size.h } });
    return Buffer.from(png);
  } finally {
    await browser.close();
  }
}
