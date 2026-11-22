// Read lean4export lines into chapter 4's grammar and hand each
// declaration to the kernel. Covers the part of the format this book's
// kernel has nodes for.

import { type Expr, bvar, sort, c, app, refuse, attempt } from "./terms.ts";
import { addAxiom, addDef, addTheorem } from "./kernel3.ts";

interface Binder {
  name: number;
  type: number;
  body: number;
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
  axiom?: { name: number; type: number };
  def?: { name: number; type: number; value: number };
  thm?: { name: number; type: number; value: number };
}

// Returns the names of the declarations the kernel accepted.
export function checkExport(lines: string[]): string[] {
  const accepted: string[] = [];
  // Three tables, filled by index. A later line refers to earlier ones.
  const names: string[] = [""];
  const levels: number[] = [0];
  const exprs: Expr[] = [];
  const name = (i: number): string => names[i] ?? refuse(`name ${i} was never declared`);
  const expr = (i: number): Expr => exprs[i] ?? refuse(`expression ${i} was never declared`);
  const binder = (kind: "lam" | "pi", b: Binder): Expr => ({ kind, name: name(b.name), type: expr(b.type), body: expr(b.body) });

  for (const text of lines) {
    const l = JSON.parse(text) as Line;
    if (l.in !== undefined && l.str !== undefined) names[l.in] = [name(l.str.pre), l.str.str].filter((s) => s !== "").join(".");
    else if (l.il !== undefined && l.succ !== undefined) levels[l.il] = (levels[l.succ] ?? 0) + 1;
    else if (l.ie !== undefined) {
      if (l.sort !== undefined) exprs[l.ie] = sort(levels[l.sort] ?? refuse(`level ${l.sort} was never declared`));
      else if (l.bvar !== undefined) exprs[l.ie] = bvar(l.bvar);
      else if (l.const !== undefined) exprs[l.ie] = c(name(l.const.name));
      else if (l.app !== undefined) exprs[l.ie] = app(expr(l.app.fn), expr(l.app.arg));
      else if (l.lam !== undefined) exprs[l.ie] = binder("lam", l.lam);
      else if (l.forallE !== undefined) exprs[l.ie] = binder("pi", l.forallE);
      else console.log(`expression ${l.ie}: a node this reader does not know`);
    } else if (l.axiom !== undefined) {
      const d = l.axiom;
      if (attempt(`axiom ${name(d.name)}`, () => addAxiom(name(d.name), expr(d.type)))) accepted.push(name(d.name));
    } else if (l.def !== undefined) {
      const d = l.def;
      if (attempt(`def ${name(d.name)}`, () => addDef(name(d.name), expr(d.type), expr(d.value)))) accepted.push(name(d.name));
    } else if (l.thm !== undefined) {
      const d = l.thm;
      if (attempt(`theorem ${name(d.name)}`, () => addTheorem(name(d.name), expr(d.type), expr(d.value)))) accepted.push(name(d.name));
    }
  }
  return accepted;
}
