import { describe, expect, test } from "bun:test";
import katex from "katex";
import { equationNumbers } from "../view/equations.ts";

/** How many numbers KaTeX draws for a display, as Visual mode draws it. */
const katexCount = (env: string, inner: string) =>
  (katex.renderToString(`\\begin{${env}}${inner}\\end{${env}}`, { displayMode: true, throwOnError: false, strict: "ignore" }).match(/class="eqn-num"/g) ?? []).length;

describe("equationNumbers", () => {
  const cases: [string, string, number][] = [
    ["equation", "a = b", 1],
    ["equation", "a = b \\notag", 0],
    ["equation", "a = b \\tag{*}", 0],
    ["align", "a &= b \\\\ c &= d", 2],
    ["align", "a &= b \\nonumber \\\\ c &= d \\\\ e &= f \\\\", 3],
    ["align", "a &= \\begin{pmatrix} 1 \\\\ 2 \\end{pmatrix} \\\\ c &= d", 2],
    ["align", "a &= \\frac{1}{2} \\\\ c &= \\text{x \\\\ y}", 2],
    ["gather", "a \\\\ b \\\\ c", 3],
    ["alignat", "{2} a &= b & c &= d \\\\ e &= f & g &= h", 2],
  ];
  for (const [env, inner, count] of cases) {
    test(`${env}: ${inner}`, () => {
      expect(equationNumbers(env, inner).count).toBe(count);
      expect(katexCount(env, inner)).toBe(count);
    });
  }

  test("starred and unnumbered displays take no number", () => {
    for (const env of ["equation*", "align*", "displaymath", "math", null]) expect(equationNumbers(env, "a \\\\ b").count).toBe(0);
  });

  test("multline takes one number, eqnarray one per row", () => {
    expect(equationNumbers("multline", "a \\\\ b \\\\ c").count).toBe(1);
    expect(equationNumbers("eqnarray", "a &=& b \\\\ c &=& d").count).toBe(2);
  });

  test("a label names its row's number, or the one before in a row without one", () => {
    expect(equationNumbers("align", "a \\label{first} \\\\ b \\nonumber \\label{none} \\\\ c \\label{third}").labels).toEqual([
      { name: "first", index: 0 },
      { name: "none", index: 0 },
      { name: "third", index: 1 },
    ]);
  });

  test("a comment turns off no row's number, and its label counts for nothing", () => {
    const numbered = equationNumbers("align", "a &= b \\\\ c &= d % \\notag? \\label{old}\n");
    expect(numbered.count).toBe(2);
    expect(numbered.labels).toEqual([]);
  });

  test("a label on a tagged row names the tag", () => {
    expect(equationNumbers("equation", "E = mc^2 \\tag{E} \\label{eq:e}")).toEqual({ count: 0, labels: [{ name: "eq:e", index: -1, tag: "E" }] });
  });

  test("a commented-out \\\\ splits no row", () => {
    expect(equationNumbers("align", "a % b \\\\ c\n \\\\ d").count).toBe(2);
  });
});
