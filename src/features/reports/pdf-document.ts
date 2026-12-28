/**
 * A tiny A4 PDF writer: text, boxes and pages, nothing else. It uses the
 * Helvetica every PDF reader has, so files stay small and no font is embedded.
 * Coordinates start at the top left, in points.
 */

export const PAGE_WIDTH = 595;
export const PAGE_HEIGHT = 842;

export type Rgb = readonly [number, number, number];

export interface TextStyle {
  size: number;
  bold?: boolean;
  color?: Rgb;
}

interface TextOptions extends TextStyle {
  /** With "right", x is where the text ends. */
  align?: "left" | "right";
}

/** Widths of characters 32 to 255, in thousandths of the text size. */
// prettier-ignore
const REGULAR_WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667,
  556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556,
  556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722,
  500, 500, 500, 334, 260, 334, 584, 350, 556, 350, 222, 556, 333, 1000, 556, 556, 333, 1000, 667, 333, 1000,
  350, 611, 350, 350, 222, 222, 333, 333, 350, 556, 1000, 333, 1000, 500, 333, 944, 350, 500, 667, 278, 333,
  556, 556, 556, 556, 260, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 556, 537, 278,
  333, 333, 365, 556, 834, 834, 834, 611, 667, 667, 667, 667, 667, 667, 1000, 722, 667, 667, 667, 667, 278, 278,
  278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556,
  556, 556, 889, 500, 556, 556, 556, 556, 278, 278, 278, 278, 556, 556, 556, 556, 556, 556, 556, 584, 611, 556,
  556, 556, 556, 500, 556, 500
];
// prettier-ignore
const BOLD_WIDTHS = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722,
  611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556,
  611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778,
  556, 556, 500, 389, 280, 389, 584, 350, 556, 350, 278, 556, 500, 1000, 556, 556, 333, 1000, 667, 333, 1000,
  350, 611, 350, 350, 278, 278, 500, 500, 350, 556, 1000, 333, 1000, 556, 333, 944, 350, 500, 667, 278, 333,
  556, 556, 556, 556, 280, 556, 333, 737, 370, 556, 584, 333, 737, 333, 400, 584, 333, 333, 333, 611, 556, 278,
  333, 333, 365, 556, 834, 834, 834, 611, 722, 722, 722, 722, 722, 722, 1000, 722, 667, 667, 667, 667, 278, 278,
  278, 278, 722, 722, 778, 778, 778, 778, 778, 584, 778, 722, 722, 722, 722, 667, 667, 611, 556, 556, 556, 556,
  556, 556, 889, 556, 556, 556, 556, 556, 278, 278, 278, 278, 611, 611, 611, 611, 611, 611, 611, 584, 611, 611,
  611, 611, 611, 556, 611, 556
];

/** Characters that Windows-1252 keeps between 128 and 159. */
const WINDOWS_1252: Record<string, number> = {
  "\u20ac": 0x80, "\u201a": 0x82, "\u0192": 0x83, "\u201e": 0x84, "\u2026": 0x85, "\u2020": 0x86,
  "\u2021": 0x87, "\u02c6": 0x88, "\u2030": 0x89, "\u0160": 0x8a, "\u2039": 0x8b, "\u0152": 0x8c,
  "\u017d": 0x8e, "\u2018": 0x91, "\u2019": 0x92, "\u201c": 0x93, "\u201d": 0x94, "\u2022": 0x95,
  "\u2013": 0x96, "\u2014": 0x97, "\u02dc": 0x98, "\u2122": 0x99, "\u0161": 0x9a, "\u203a": 0x9b,
  "\u0153": 0x9c, "\u017e": 0x9e, "\u0178": 0x9f
};

/** Letters and signs Helvetica doesn't have, written the closest way. */
const REPLACEMENTS: Record<string, string> = {
  "\u20a6": "NGN", "\u2192": ">", "\u2212": "-", "\u2010": "-", "\u2011": "-",
  "\u0186": "O", "\u0254": "o", "\u0190": "E", "\u025b": "e", "\u018e": "E", "\u01dd": "e", "\u0259": "e",
  "\u014a": "N", "\u014b": "n", "\u0181": "B", "\u0253": "b", "\u018a": "D", "\u0257": "d", "\u0268": "i",
  "\u0289": "u"
};

/** The text as single-byte characters; emoji and other scripts are dropped. */
export function toPdfText(text: string): string {
  let result = "";
  for (const char of text.normalize("NFC").replace(/\s/g, " ")) {
    const code = char.codePointAt(0)!;
    if ((code >= 32 && code < 127) || (code >= 160 && code < 256)) {
      result += char;
    } else if (WINDOWS_1252[char]) {
      result += String.fromCharCode(WINDOWS_1252[char]);
    } else {
      const base = REPLACEMENTS[char] ?? char.normalize("NFD").charAt(0);
      result += REPLACEMENTS[base] ?? (/^[\x20-\x7e]+$/.test(base) ? base : "");
    }
  }
  return result.replace(/ {2,}/g, " ").trim();
}

export function textWidth(text: string, { size, bold }: TextStyle): number {
  return encodedWidth(toPdfText(text), size, bold);
}

function encodedWidth(encoded: string, size: number, bold = false) {
  const widths = bold ? BOLD_WIDTHS : REGULAR_WIDTHS;
  let total = 0;
  for (let i = 0; i < encoded.length; i++) total += widths[encoded.charCodeAt(i) - 32] ?? 0;
  return (total * size) / 1000;
}

/** Splits text to fit a column; what doesn't fit in [maxLines] ends with "…". */
export function wrapText(text: string, width: number, maxLines: number, style: TextStyle): string[] {
  const fits = (line: string) => textWidth(line, style) <= width;
  const lines: string[] = [];
  let line = "";

  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && fits(`${line} ${word}`)) {
      line = `${line} ${word}`;
      continue;
    }
    if (line) lines.push(line);
    // A word longer than the column is cut wherever it has to be.
    while (!fits(word)) {
      const chars = [...word];
      let count = 1;
      while (count < chars.length && fits(chars.slice(0, count + 1).join(""))) count++;
      lines.push(chars.slice(0, count).join(""));
      word = chars.slice(count).join("");
    }
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;

  let last = [...lines[maxLines - 1]];
  while (last.length > 0 && !fits(`${last.join("")}…`)) last = last.slice(0, -1);
  return [...lines.slice(0, maxLines - 1), `${last.join("").trimEnd()}…`];
}

export class PdfDocument {
  private readonly pages: string[][] = [];

  constructor(private readonly title: string) {
    this.addPage();
  }

  get pageCount() {
    return this.pages.length;
  }

  addPage() {
    this.pages.push([]);
  }

  /** Draws on the last page, or on [page], counted from 0. */
  text(text: string, x: number, y: number, options: TextOptions, page = this.pages.length - 1) {
    const { size, bold, color = [0, 0, 0], align } = options;
    const encoded = toPdfText(text);
    const left = align === "right" ? x - encodedWidth(encoded, size, bold) : x;
    this.pages[page].push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb(color)} rg ${num(left)} ${num(PAGE_HEIGHT - y)} Td (${escapeText(encoded)}) Tj ET`
    );
  }

  /** [y] is the top edge. */
  rect(x: number, y: number, width: number, height: number, color: Rgb) {
    this.pages[this.pages.length - 1].push(
      `${rgb(color)} rg ${num(x)} ${num(PAGE_HEIGHT - y - height)} ${num(width)} ${num(height)} re f`
    );
  }

  toBytes(): Uint8Array<ArrayBuffer> {
    const pageId = (index: number) => 6 + index * 2;
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] /Count ${this.pages.length} >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
      `<< /Title (${escapeText(toPdfText(this.title))}) /Producer (Moniilog) >>`
    ];
    this.pages.forEach((page, index) => {
      const stream = page.join("\n");
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId(index) + 1} 0 R >>`,
        `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
      );
    });

    // Every character is one byte, so string lengths are file offsets.
    let file = "%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n";
    const offsets = objects.map((object, index) => {
      const offset = file.length;
      file += `${index + 1} 0 obj\n${object}\nendobj\n`;
      return offset;
    });
    const xref = file.length;
    file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    file += offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
    file += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    return Uint8Array.from(file, (char) => char.charCodeAt(0));
  }
}

function escapeText(encoded: string) {
  return encoded.replace(/[\\()]/g, "\\$&");
}

function rgb(color: Rgb) {
  return color.map((value) => num(value / 255)).join(" ");
}

function num(value: number) {
  return String(Math.round(value * 1000) / 1000);
}
