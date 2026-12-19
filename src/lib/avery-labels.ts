/**
 * Adress-Etiketten als Word-Datei für Avery Zweckform 3652 (A4, 21 Etiketten, 3 × 7, je 70 × 42,3 mm, randlos).
 * Die Datei wird direkt als .docx gebaut (WordprocessingML), damit die Masse exakt stimmen.
 * Drucken: in Word «Tatsächliche Grösse» / 100 %, nicht «An Seite anpassen».
 */
import JSZip from "jszip";

const MM = 56.6929; // Twips pro Millimeter
const COLS = 3;
const ROWS = 7;
export const LABELS_PER_SHEET = COLS * ROWS;

const PAGE_W = Math.round(210 * MM);
const PAGE_H = Math.round(297 * MM);
const LABEL_W = Math.round(70 * MM);
const LABEL_H = Math.round(42.3 * MM);
// Blatt ist 297 mm hoch, 7 × 42,3 = 296,1 mm: der Rest verteilt sich oben und unten
const TOP = Math.round(((297 - ROWS * 42.3) / 2) * MM);
const PAD_X = Math.round(6 * MM);

function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cell(lines: string[]): string {
  const paras = (lines.length ? lines : [""])
    .map(
      (t, i) =>
        `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="260" w:lineRule="auto"/></w:pPr>${
          t ? `<w:r><w:rPr>${i === 0 ? "<w:b/>" : ""}<w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>` : ""
        }</w:p>`,
    )
    .join("");
  return `<w:tc><w:tcPr><w:tcW w:w="${LABEL_W}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>${paras}</w:tc>`;
}

function documentXml(labels: string[][]): string {
  const rows: string[] = [];
  for (let i = 0; i < labels.length; i += COLS) {
    const cells = Array.from({ length: COLS }, (_, c) => cell(labels[i + c] ?? []));
    rows.push(
      `<w:tr><w:trPr><w:trHeight w:val="${LABEL_H}" w:hRule="exact"/><w:cantSplit/></w:trPr>${cells.join("")}</w:tr>`,
    );
  }
  const grid = Array.from({ length: COLS }, () => `<w:gridCol w:w="${LABEL_W}"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:tbl>
<w:tblPr>
<w:tblW w:w="${LABEL_W * COLS}" w:type="dxa"/>
<w:tblLayout w:type="fixed"/>
<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>
<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="${PAD_X}" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="${PAD_X}" w:type="dxa"/></w:tblCellMar>
</w:tblPr>
<w:tblGrid>${grid}</w:tblGrid>
${rows.join("\n")}
</w:tbl>
<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p>
<w:sectPr>
<w:pgSz w:w="${PAGE_W}" w:h="${PAGE_H}"/>
<w:pgMar w:top="${TOP}" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/>
</w:sectPr>
</w:body>
</w:document>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults>
<w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial" w:eastAsia="Arial"/><w:sz w:val="20"/><w:lang w:val="de-CH"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:pPrDefault>
</w:docDefaults>
</w:styles>`;

/** Adresszeilen eines Kontakts: Firma (falls vorhanden), Name, Strasse, PLZ Ort */
export function addressLines(c: { name: string; organization?: string | null; street?: string | null; postal_code?: string | null; city?: string | null }): string[] | null {
  const street = (c.street ?? "").trim();
  const place = [c.postal_code, c.city].map((v) => (v ?? "").trim()).filter(Boolean).join(" ");
  if (!street || !place) return null;
  const org = (c.organization ?? "").trim();
  const name = c.name.trim();
  return [...(org && org.toLowerCase() !== name.toLowerCase() ? [org] : []), name, street, place];
}

/**
 * Word-Datei mit den Etiketten. start = erstes freies Etikett auf dem ersten Blatt (1–21),
 * damit angebrauchte Bögen weiterverwendet werden können.
 */
export async function buildAveryDocx(addresses: string[][], start = 1): Promise<Buffer> {
  const skip = Math.min(Math.max(Math.round(start) || 1, 1), LABELS_PER_SHEET) - 1;
  const labels: string[][] = [...Array.from({ length: skip }, () => []), ...addresses];
  // Auf volle Zeilen auffüllen
  while (labels.length % COLS !== 0) labels.push([]);

  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`,
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`,
  );
  zip.file(
    "word/_rels/document.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  );
  zip.file("word/styles.xml", STYLES);
  zip.file("word/document.xml", documentXml(labels));
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
