// Read lean4export lines into chapter 4's grammar and hand each
// declaration to the kernel. Covers the part of the format this book's
// kernel has nodes for, and says so when a line is outside it.

import { type Expr, bvar, sort, c, app, refuse, attempt } from "./terms.ts";
import { addAxiom, addDef, addTheorem } from "./kernel3.ts";

interface Binder {
  name: number;
  type: number;
  body: number;
}
interface Statement {
  name: number;
  levelParams: number[];
  type: number;
  value?: number;
}
interface Line {
  in?: number;
  str?: { pre: number; str: string };
  il?: number;
  succ?: number;
  ie?: number;
  sort?: number;
  bvar?: number;
  const?: { name: number; us: number[] };
  app?: { fn: number; arg: number };
  lam?: Binder;
  forallE?: Binder;
  axiom?: Statement;
  def?: Statement;
  thm?: Statement;
}

// Three tables, filled by index. A later line refers to earlier ones.
class Tables {
  names: string[] = [""];
  levels: number[] = [0];
  exprs: Expr[] = [];
  name = (i: number): string => this.names[i] ?? refuse(`name ${i} was never declared`);
  level = (i: number): number => this.levels[i] ?? refuse(`level ${i} was never declared`);
  expr = (i: number): Expr => this.exprs[i] ?? refuse(`expression ${i} was never declared`);
}

// Read one line into the tables. False means: not a table line.
function readTable(l: Line, t: Tables): boolean {
  if (l.in !== undefined && l.str !== undefined) t.names[l.in] = [t.name(l.str.pre), l.str.str].filter((s) => s !== "").join(".");
  else if (l.il !== undefined && l.succ !== undefined) t.levels[l.il] = t.level(l.succ) + 1;
  else if (l.ie === undefined) return false;
  else if (l.sort !== undefined) t.exprs[l.ie] = sort(t.level(l.sort));
  else if (l.bvar !== undefined) t.exprs[l.ie] = bvar(l.bvar);
  else if (l.const !== undefined) t.exprs[l.ie] = c(t.name(l.const.name));
  else if (l.app !== undefined) t.exprs[l.ie] = app(t.expr(l.app.fn), t.expr(l.app.arg));
  else if (l.lam !== undefined) t.exprs[l.ie] = { kind: "lam", ...binder(l.lam, t) };
  else if (l.forallE !== undefined) t.exprs[l.ie] = { kind: "pi", ...binder(l.forallE, t) };
  else return false;
  return true;
}

const binder = (b: Binder, t: Tables): { name: string; type: Expr; body: Expr } => ({ name: t.name(b.name), type: t.expr(b.type), body: t.expr(b.body) });

// Check a whole file. Returns the names the kernel accepted.
export function checkExport(lines: string[]): string[] {
  const t = new Tables();
  const accepted: string[] = [];
  for (const [i, text] of lines.entries()) {
    try {
      const l = JSON.parse(text) as Line;
      if (readTable(l, t) || text.startsWith('{"meta"')) continue;
      const d = l.axiom ?? l.def ?? l.thm ?? refuse("a kind of line this reader does not know");
      const kind = l.axiom ? "axiom" : l.def ? "def" : "theorem";
      const ok = attempt(`${kind} ${t.names[d.name] ?? d.name}`, () => {
        if (d.levelParams.length > 0) refuse("universe parameters are outside this book's kernel");
        if (kind === "axiom") addAxiom(t.name(d.name), t.expr(d.type));
        else (kind === "def" ? addDef : addTheorem)(t.name(d.name), t.expr(d.type), t.expr(d.value ?? -1));
      });
      if (ok) accepted.push(t.name(d.name));
    } catch (err) {
      // The line leaves a hole in its table. A declaration that needs the
      // missing entry is refused when its turn comes.
      console.log(`${`line ${i + 1}`.padEnd(28)} : skipped, ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return accepted;
}
