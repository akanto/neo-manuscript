/** Environments that number each of their rows, as amsmath's align does. */
const ROW_ENVS = new Set(["align", "gather", "alignat", "flalign", "eqnarray", "xalignat"]);
/** Environments that number the whole display once. */
const ONE_ENVS = new Set(["equation", "multline"]);

/**
 * A display's equation numbers: how many it takes, and for each label in it the 0-based number among them (-1 before
 * the first), or the text of its row's \tag, which a reference to it shows.
 */
export interface Numbered {
  count: number;
  labels: { name: string; index: number; tag?: string }[];
}

/** Whether a math environment numbers anything: none of the starred ones, nor displaymath and math. */
export const numbersEquations = (env: string | null) => env !== null && (ROW_ENVS.has(env) || ONE_ENVS.has(env));

/**
 * The numbers a math environment takes, as LaTeX gives them: one for equation and multline, one per row (split at
 * `\\` outside braces and inner environments, a last empty row included, as amsmath numbers it) for align and its
 * kin. A row with \nonumber, \notag or \tag takes none. `inner` is the environment's body.
 */
export function equationNumbers(env: string | null, inner: string): Numbered {
  if (!numbersEquations(env)) return { count: 0, labels: [] };
  const rows = ROW_ENVS.has(env!) ? splitRows(inner) : [inner];
  let count = 0;
  const labels: Numbered["labels"] = [];
  for (const written of rows) {
    // What a comment holds counts for nothing.
    const row = written.replace(/(^|[^\\])%.*$/gm, "$1");
    const numbered = !/\\(nonumber|notag|tag)\b/.test(row);
    if (numbered) count++;
    const tag = /\\tag\*?\s*\{([^}]*)\}/.exec(row)?.[1];
    // A label in a row without a number names the number before it, as \label does in LaTeX, or the row's tag.
    for (const match of row.matchAll(/\\label\s*\{([^}]*)\}/g)) labels.push({ name: match[1]!, index: count - 1, ...(tag !== undefined && { tag }) });
  }
  return { count, labels };
}

/** A body's rows, split at the `\\` that are neither inside braces nor inside an inner environment (matrix, cases). */
function splitRows(inner: string): string[] {
  const rows: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === "%") {
      const end = inner.indexOf("\n", i);
      i = end === -1 ? inner.length : end;
    } else if (c === "{") depth++;
    else if (c === "}") depth = Math.max(0, depth - 1);
    else if (c === "\\") {
      const rest = inner.slice(i + 1, i + 7);
      if (rest.startsWith("begin")) depth++;
      else if (rest.startsWith("end")) depth = Math.max(0, depth - 1);
      else if (inner[i + 1] === "\\" && depth === 0) {
        rows.push(inner.slice(start, i));
        start = i + 2;
      }
      i++;
    }
  }
  rows.push(inner.slice(start));
  return rows;
}
