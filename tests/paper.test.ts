import { describe, expect, test } from "bun:test";
import { paperOf } from "../core/paper.ts";

const doc = (head: string, body = "") => `${head}\n\\begin{document}\n${body}\n\\end{document}\n`;

describe("paperOf", () => {
  test("article defaults to one 10pt column of 345pt in Computer Modern", () => {
    expect(paperOf(doc("\\documentclass{article}"))).toEqual({
      look: "article",
      className: "article",
      columns: 1,
      fontPt: 10,
      textWidthPt: 345,
      columnWidthPt: 345,
      typeface: "computer-modern",
    });
  });

  test("article 11pt and 12pt widen the text", () => {
    expect(paperOf(doc("\\documentclass[11pt]{article}"))).toMatchObject({ fontPt: 11, textWidthPt: 360 });
    expect(paperOf(doc("\\documentclass[12pt]{report}"))).toMatchObject({ fontPt: 12, textWidthPt: 390 });
  });

  test("article twocolumn fills the paper less 2in, with a 10pt gap", () => {
    expect(paperOf(doc("\\documentclass[twocolumn]{article}"))).toMatchObject({ columns: 2, textWidthPt: 470, columnWidthPt: 230 });
    expect(paperOf(doc("\\documentclass[a4paper,twocolumn]{article}"))).toMatchObject({ columns: 2, textWidthPt: 453, columnWidthPt: 221 });
  });

  test("geometry margin=1in on letter and on A4", () => {
    const letter = paperOf(doc("\\documentclass{article}\n\\usepackage[margin=1in]{geometry}"));
    expect(letter).toMatchObject({ textWidthPt: 470, columnWidthPt: 470 });
    const a4 = paperOf(doc("\\documentclass[a4paper]{article}\n\\usepackage[margin=1in]{geometry}"));
    expect(a4?.textWidthPt).toBe(453);
    const a4Option = paperOf(doc("\\documentclass{article}\n\\usepackage[a4paper,margin=2.5cm]{geometry}"));
    expect(a4Option?.textWidthPt).toBe(Math.round(210 * 2.8452756 - 2 * 2.5 * 28.452756));
  });

  test("\\geometry and textwidth, left and right keys", () => {
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage{geometry}\n\\geometry{textwidth=400pt}"))?.textWidthPt).toBe(400);
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage[left=1in,right=2in]{geometry}"))?.textWidthPt).toBe(Math.round(614.295 - 3 * 72.27));
  });

  test("geometry that can't be resolved keeps the class's widths", () => {
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage[margin=\\mymargin]{geometry}"))?.textWidthPt).toBe(345);
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage[landscape]{geometry}"))?.textWidthPt).toBe(345);
  });

  test("two columns with geometry use the class's gap", () => {
    expect(paperOf(doc("\\documentclass[twocolumn]{article}\n\\usepackage[margin=1in]{geometry}"))?.columnWidthPt).toBe(230);
  });

  test("IEEEtran conference is two columns of about 252pt in Times", () => {
    expect(paperOf(doc("\\documentclass[conference]{IEEEtran}"))).toEqual({
      look: "ieee",
      className: "IEEEtran",
      columns: 2,
      fontPt: 10,
      textWidthPt: 516,
      columnWidthPt: 252,
      typeface: "times",
    });
  });

  test("IEEEtran onecolumn and draftcls, and font sizes", () => {
    expect(paperOf(doc("\\documentclass[onecolumn]{IEEEtran}"))).toMatchObject({ columns: 1, textWidthPt: 516, columnWidthPt: 516 });
    expect(paperOf(doc("\\documentclass[draftcls,onecolumn]{IEEEtran}"))).toMatchObject({ columns: 1, textWidthPt: 470 });
    expect(paperOf(doc("\\documentclass[draftcls]{IEEEtran}"))).toMatchObject({ columns: 1 });
    expect(paperOf(doc("\\documentclass[9pt,journal]{IEEEtran}"))).toMatchObject({ fontPt: 9, columns: 2 });
    expect(paperOf(doc("\\documentclass[compsoc,conference]{IEEEtran}"))).toMatchObject({ columns: 2, textWidthPt: 506, columnWidthPt: 244 });
  });

  test("acmart sigconf is two 9pt columns in Libertine, acmsmall one", () => {
    expect(paperOf(doc("\\documentclass[sigconf]{acmart}"))).toMatchObject({
      look: "acm",
      columns: 2,
      fontPt: 9,
      typeface: "libertine",
      columnWidthPt: 241,
    });
    expect(paperOf(doc("\\documentclass[acmsmall]{acmart}"))).toMatchObject({ look: "acm", columns: 1, fontPt: 10 });
    expect(paperOf(doc("\\documentclass[manuscript,review]{acmart}"))).toMatchObject({ columns: 1 });
  });

  test("llncs is one 10pt column", () => {
    expect(paperOf(doc("\\documentclass{llncs}"))).toMatchObject({ look: "llncs", columns: 1, fontPt: 10, textWidthPt: 347, columnWidthPt: 347 });
  });

  test("revtex4-2 reprint is two columns, preprint one", () => {
    expect(paperOf(doc("\\documentclass[reprint]{revtex4-2}"))).toMatchObject({ look: "revtex", columns: 2, fontPt: 10, textWidthPt: 510, columnWidthPt: 246 });
    expect(paperOf(doc("\\documentclass[preprint]{revtex4-2}"))).toMatchObject({ look: "revtex", columns: 1, fontPt: 12, textWidthPt: 468 });
    expect(paperOf(doc("\\documentclass{revtex4-2}"))).toMatchObject({ columns: 1, fontPt: 10 });
  });

  test("elsarticle preprint is one 12pt column, 5p two", () => {
    expect(paperOf(doc("\\documentclass[preprint]{elsarticle}"))).toMatchObject({ look: "elsarticle", columns: 1, fontPt: 12 });
    expect(paperOf(doc("\\documentclass[5p]{elsarticle}"))).toMatchObject({ columns: 2, fontPt: 10, columnWidthPt: 252 });
  });

  test("other classes look like article", () => {
    expect(paperOf(doc("\\documentclass{scrartcl}"))).toMatchObject({ look: "article", className: "scrartcl" });
    expect(paperOf(doc("\\documentclass{amsart}"))?.look).toBe("article");
  });

  test("packages choose the typeface, the last one winning", () => {
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage{mathptmx}"))?.typeface).toBe("times");
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage[T1]{fontenc}\n\\usepackage{amsmath,palatino}"))?.typeface).toBe("palatino");
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage{XCharter}"))?.typeface).toBe("charter");
    expect(paperOf(doc("\\documentclass{IEEEtran}\n\\usepackage{lmodern}"))?.typeface).toBe("computer-modern");
    expect(paperOf(doc("\\documentclass{acmart}\n\\usepackage{newpxtext}"))?.typeface).toBe("palatino");
  });

  test("a commented-out package doesn't count", () => {
    expect(paperOf(doc("\\documentclass{article}\n% \\usepackage{times}"))?.typeface).toBe("computer-modern");
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage{amsmath} % \\usepackage{times}"))?.typeface).toBe("computer-modern");
  });

  test("a document with no \\documentclass in its preamble is null", () => {
    expect(paperOf("Just some text.")).toBeNull();
    expect(paperOf("\\begin{document}\n\\documentclass{article}\n\\end{document}")).toBeNull();
    expect(paperOf("% \\documentclass{article}\n\\begin{document}x\\end{document}")).toBeNull();
  });

  test("a \\documentclass over lines, with a comment, after a magic comment", () => {
    const text = "% !TEX program = pdflatex\n% a note\n\\documentclass[\n  twocolumn, % two columns\n  11pt\n]{article}\n\\begin{document}\n";
    expect(paperOf(text)).toMatchObject({ className: "article", columns: 2, fontPt: 11 });
  });

  test("a text with no \\begin{document} reads the whole of it", () => {
    expect(paperOf("\\documentclass[12pt]{article}\n")).toMatchObject({ fontPt: 12 });
  });

  test("a % after a \\\\ line break starts a comment, and an escaped \\% does not", () => {
    expect(paperOf(doc("\\documentclass{article}\nfoo\\\\% \\usepackage{times}"))?.typeface).toBe("computer-modern");
    expect(paperOf(doc("\\documentclass{article}\n\\usepackage{times} 50\\% off"))?.typeface).toBe("times");
  });

  test("a subfiles chapter has no paper of its own", () => {
    expect(paperOf(doc("\\documentclass[../main.tex]{subfiles}"))).toBeNull();
  });
});
