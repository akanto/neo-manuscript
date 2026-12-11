/**
 * The paper a LaTeX document is set on, read from its preamble: its class's look, the columns, the font size, the
 * widths of the text and of a column, and the typeface. Visual mode draws the text at this measure and in this look.
 * The widths are those of the class's own files, so lines wrap about where the PDF's do.
 */

/** The classes Visual mode has a look for; any other class looks like article. */
export type PaperLook = "article" | "ieee" | "acm" | "llncs" | "revtex" | "elsarticle";

/** The typefaces Visual mode can stand in for. */
export type Typeface = "computer-modern" | "times" | "libertine" | "palatino" | "charter";

export interface Paper {
  look: PaperLook;
  /** The document class as named, e.g. "IEEEtran", "acmart". */
  className: string;
  columns: 1 | 2;
  /** The body text's size, in points. */
  fontPt: number;
  /** The text block's width, both columns and the gap between them, in points. */
  textWidthPt: number;
  /** One column's width, in points; textWidthPt with one column. */
  columnWidthPt: number;
  typeface: Typeface;
}

/** The paper of a document with no \documentclass of its own and no main file to read one from. */
export const DEFAULT_PAPER: Paper = {
  look: "article",
  className: "article",
  columns: 1,
  fontPt: 10,
  textWidthPt: 345,
  columnWidthPt: 345,
  typeface: "computer-modern",
};

// TeX points in each unit.
const PT_PER: Record<string, number> = { pt: 1, in: 72.27, cm: 72.27 / 2.54, mm: 72.27 / 25.4, bp: 72.27 / 72, pc: 12 };

/** A dimension such as "1in" or "2.5cm" in points, or null when it isn't a plain one. */
function dimension(text: string): number | null {
  const match = /^\s*(-?\d*\.?\d+)\s*(pt|in|cm|mm|bp|pc)\s*$/.exec(text);
  return match ? Number(match[1]) * PT_PER[match[2]!]! : null;
}

// Paper widths in points, as the class files set them (letter 8.5in, A4 210mm, and so on).
const PAPER_WIDTH: Record<string, number> = {
  letterpaper: 8.5 * 72.27,
  legalpaper: 8.5 * 72.27,
  a4paper: 210 * PT_PER.mm!,
  a5paper: 148 * PT_PER.mm!,
  b5paper: 176 * PT_PER.mm!,
  executivepaper: 7.25 * 72.27,
};

/** The text without its `%` comments. */
function stripComments(text: string): string {
  // A % starts a comment unless an odd number of backslashes escapes it: \\% is a line break, then a comment.
  return text.replace(/(^|[^\\])((?:\\\\)*)%.*$/gm, "$1$2");
}

/** Splits "a, b=c{d,e}" at the commas outside braces. */
function splitList(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if (char === "{") depth++;
    if (char === "}") depth--;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  parts.push(current.trim());
  return parts.filter(Boolean);
}

interface Base {
  look: PaperLook;
  columns: 1 | 2;
  fontPt: number;
  textWidthPt: number;
  columnSepPt: number;
  typeface: Typeface;
}

const ACM_CLASSES = new Set(["acmart", "sig-alternate", "sig-alt-release2", "acm_proc_article-sp", "acmsmall", "acmlarge", "acmtog", "sigplanconf"]);

function lookOf(className: string): PaperLook {
  if (className === "IEEEtran") return "ieee";
  if (ACM_CLASSES.has(className)) return "acm";
  if (className === "llncs") return "llncs";
  if (/^revtex4(-[12])?$/.test(className)) return "revtex";
  if (className === "elsarticle") return "elsarticle";
  return "article";
}

function fontOption(options: string[], allowed: number[], fallback: number): number {
  let size = fallback;
  for (const option of options) {
    const match = /^(\d+)pt$/.exec(option);
    if (match && allowed.includes(Number(match[1]))) size = Number(match[1]);
  }
  return size;
}

function paperWidthOf(options: string[]): number {
  let width = PAPER_WIDTH.letterpaper!;
  for (const option of options) if (PAPER_WIDTH[option] !== undefined) width = PAPER_WIDTH[option]!;
  return width;
}

/** The class's own widths for these options. */
function baseOf(className: string, options: string[]): Base {
  const look = lookOf(className);
  const has = (name: string) => options.includes(name);
  const lastOf = (a: string, b: string) => {
    const index = (name: string) => options.lastIndexOf(name);
    return index(a) > index(b) ? a : index(b) >= 0 ? b : null;
  };
  const paperWidth = paperWidthOf(options);
  if (look === "ieee") {
    const fontPt = fontOption(options, [9, 10, 11, 12], 10);
    // IEEEtran.cls: \columnsep 1pc and \textwidth 43pc, whatever the paper.
    let textWidthPt = 43 * 12;
    let columnSepPt = 12;
    if (has("compsoc")) {
      if (has("conference")) {
        // IEEEtran.cls: compsoc conference has \columnsep 0.25in and 0.75in side margins.
        columnSepPt = 0.25 * 72.27;
        textWidthPt = paperWidth - 1.5 * 72.27;
      } else {
        // IEEEtran.cls: compsoc has \columnsep 12bp and \textwidth 7in plus \columnsep.
        columnSepPt = 12 * PT_PER.bp!;
        textWidthPt = 7 * 72.27 + columnSepPt;
      }
    }
    const draft = has("draftcls") || has("draftclsnofoot");
    // IEEEtran.cls: draft mode sets 1in side margins.
    if (draft) textWidthPt = paperWidth - 2 * 72.27;
    const columns = draft || lastOf("onecolumn", "twocolumn") === "onecolumn" ? 1 : 2;
    return { look, columns, fontPt, textWidthPt, columnSepPt, typeface: "times" };
  }
  if (look === "acm") {
    const format = options.find((o) => ["sigconf", "sigplan", "acmsmall", "acmlarge", "acmtog", "manuscript"].includes(o)) ?? (className === "acmart" ? "manuscript" : className === "sigplanconf" ? "sigplan" : className === "sig-alternate" || className === "sig-alt-release2" || className === "acm_proc_article-sp" ? "sigconf" : className);
    // acmart's documentation and class file: sigconf is 9pt in 7in of text with 3.33in columns; the rest are from the
    // formats' page sizes (acmsmall 6.75in x 10in, acmlarge 8.5in x 11in, acmtog 7in x 10in), from memory.
    const table: Record<string, [number, 1 | 2, number, number]> = {
      sigconf: [9, 2, 7 * 72.27, 0.33 * 72.27],
      sigplan: [10, 2, 7 * 72.27, 0.33 * 72.27],
      acmsmall: [10, 1, 5.5 * 72.27, 0],
      acmlarge: [10, 1, 6.5 * 72.27, 0],
      acmtog: [9, 2, 6.5 * 72.27, 0.28 * 72.27],
      manuscript: [10, 1, 6.5 * 72.27, 0],
    };
    const [fontPt, columns, textWidthPt, columnSepPt] = table[format] ?? table.sigconf!;
    return { look, columns, fontPt, textWidthPt, columnSepPt, typeface: "libertine" };
  }
  if (look === "llncs") {
    // llncs.cls: \textwidth 12.2cm, one column, 10pt.
    return { look, columns: 1, fontPt: 10, textWidthPt: 12.2 * PT_PER.cm!, columnSepPt: 0, typeface: "computer-modern" };
  }
  if (look === "revtex") {
    // revtex4-2.cls: preprint is 12pt, reprint two columns at 10pt, the default is one column at 10pt; the widths are
    // those of aps10pt4-2.rtx (42.5pc, columnsep 1.5pc) and aps11pt4-2.rtx and aps12pt4-2.rtx (468pt, columnsep 10pt).
    let fontPt = 10;
    let columns: 1 | 2 = 1;
    for (const option of options) {
      if (option === "preprint") fontPt = 12;
      if (option === "reprint") {
        fontPt = 10;
        columns = 2;
      }
      if (option === "onecolumn") columns = 1;
      if (option === "twocolumn") columns = 2;
    }
    fontPt = fontOption(options, [10, 11, 12], fontPt);
    const small = fontPt === 10;
    return { look, columns, fontPt, textWidthPt: small ? 42.5 * 12 : 468, columnSepPt: small ? 18 : 10, typeface: "computer-modern" };
  }
  if (look === "elsarticle") {
    // elsarticle's documentation (from memory): preprint is 12pt in one column; 1p is 384pt wide, 3p 468pt and 5p
    // 522pt in two columns, each 10pt, with a 18pt gap.
    let fontPt = 12;
    let textWidthPt = 468;
    let columns: 1 | 2 = 1;
    let columnSepPt = 0;
    for (const option of options) {
      if (option === "preprint") [fontPt, textWidthPt] = [12, 468];
      if (option === "1p") [fontPt, textWidthPt] = [10, 384];
      if (option === "3p") [fontPt, textWidthPt] = [10, 468];
      if (option === "5p") [fontPt, textWidthPt, columns, columnSepPt] = [10, 522, 2, 18];
      if (option === "final") fontPt = 10;
    }
    fontPt = fontOption(options, [10, 11, 12], fontPt);
    if (has("twocolumn")) [columns, columnSepPt] = [2, 18];
    return { look, columns, fontPt, textWidthPt, columnSepPt, typeface: "computer-modern" };
  }
  // article.cls with size10.clo to size12.clo: textwidth is 345, 360 or 390pt in one column, or the paper less 2in
  // when that is narrower; two columns use up to twice that, with \columnsep 10pt.
  const fontPt = fontOption(options, [10, 11, 12], 10);
  const columns: 1 | 2 = has("twocolumn") && lastOf("onecolumn", "twocolumn") !== "onecolumn" ? 2 : 1;
  const base = fontPt === 12 ? 390 : fontPt === 11 ? 360 : 345;
  const textWidthPt = Math.min(paperWidth - 2 * 72.27, base * columns);
  return { look, columns, fontPt, textWidthPt, columnSepPt: columns === 2 ? 10 : 0, typeface: "computer-modern" };
}

/** The text width the geometry options give, or null when they leave the class's. */
function geometryWidth(options: string[], paperWidth: number): number | null {
  let width = paperWidth;
  let left: number | null = null;
  let right: number | null = null;
  let text: number | null = null;
  let touched = false;
  for (const option of options) {
    const at = option.indexOf("=");
    const key = (at < 0 ? option : option.slice(0, at)).trim();
    const value = at < 0 ? "" : option.slice(at + 1).trim();
    if (PAPER_WIDTH[key] !== undefined) {
      width = PAPER_WIDTH[key]!;
      continue;
    }
    if (key === "paper" && PAPER_WIDTH[`${value}paper`] !== undefined) {
      width = PAPER_WIDTH[`${value}paper`]!;
      continue;
    }
    const plain = /^\{?\s*([^{},]*)\s*\}?$/.exec(value)?.[1] ?? "";
    const dim = dimension(plain);
    if (["margin", "hmargin", "left", "lmargin", "inner", "right", "rmargin", "outer", "textwidth", "width", "total"].includes(key) && dim === null) {
      // A pair such as hmargin={1in,2in}.
      const pair = /^\{\s*([^,{}]+),([^,{}]+)\}$/.exec(value);
      const a = pair ? dimension(pair[1]!) : null;
      const b = pair ? dimension(pair[2]!) : null;
      if (a !== null && b !== null && (key === "hmargin" || key === "margin")) {
        left = a;
        right = b;
        touched = true;
      } else if (key === "margin" || key === "hmargin" || key === "textwidth" || key === "width" || key === "total") {
        text = null;
        return null;
      }
      continue;
    }
    if (dim === null) continue;
    if (key === "margin" || key === "hmargin") [left, right, text] = [dim, dim, null];
    else if (key === "left" || key === "lmargin" || key === "inner") [left, text] = [dim, null];
    else if (key === "right" || key === "rmargin" || key === "outer") [right, text] = [dim, null];
    else if (key === "textwidth" || key === "width" || key === "total") text = dim;
    else continue;
    touched = true;
  }
  if (text !== null) return text;
  if (!touched) return null;
  // With one margin given, geometry centres the text, so the other is the same.
  const l = left ?? right;
  const r = right ?? left;
  return l === null || r === null ? null : width - l - r;
}

const TYPEFACE_PACKAGES: Record<string, Typeface> = {
  times: "times",
  mathptmx: "times",
  newtxtext: "times",
  txfonts: "times",
  ptm: "times",
  libertine: "libertine",
  libertinus: "libertine",
  libertinust1math: "libertine",
  mathpazo: "palatino",
  palatino: "palatino",
  newpxtext: "palatino",
  pxfonts: "palatino",
  charter: "charter",
  XCharter: "charter",
  lmodern: "computer-modern",
};

/** The paper the preamble of `text` names, or null when it has no \documentclass. */
export function paperOf(text: string): Paper | null {
  const begin = text.search(/\\begin\s*\{document\}/);
  const preamble = stripComments(begin < 0 ? text : text.slice(0, begin));
  const doc = /\\documentclass\s*(?:\[([^\]]*)\])?\s*\{([^}]*)\}/.exec(preamble);
  if (!doc) return null;
  const className = doc[2]!.trim();
  // A subfiles chapter is set on its main file's paper, which the caller reads.
  if (className === "subfiles") return null;
  const classOptions = splitList((doc[1] ?? "").replace(/\s+/g, " "));
  const base = baseOf(className, classOptions);

  let typeface = base.typeface;
  const geometry: string[] = [];
  const rest = preamble.slice(doc.index + doc[0].length);
  const commands = /\\usepackage\s*(?:\[([^\]]*)\])?\s*\{([^}]*)\}|\\geometry\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g;
  for (const match of rest.matchAll(commands)) {
    if (match[3] !== undefined) {
      geometry.push(...splitList(match[3]));
      continue;
    }
    for (const name of match[2]!.split(",").map((n) => n.trim())) {
      if (name === "geometry") geometry.push(...splitList(match[1] ?? ""));
      const face = TYPEFACE_PACKAGES[name];
      if (face) typeface = face;
    }
  }

  const fromGeometry = geometryWidth(geometry, paperWidthOf(classOptions));
  const textWidth = fromGeometry !== null && fromGeometry > 0 ? fromGeometry : base.textWidthPt;
  const columnWidth = base.columns === 2 ? (textWidth - base.columnSepPt) / 2 : textWidth;
  return {
    look: base.look,
    className,
    columns: base.columns,
    fontPt: base.fontPt,
    textWidthPt: Math.round(textWidth),
    columnWidthPt: base.columns === 2 ? Math.round(columnWidth) : Math.round(textWidth),
    typeface,
  };
}
