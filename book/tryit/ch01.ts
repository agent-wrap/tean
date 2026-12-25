// Chapter 1 — Three nodes. The whole language, and its one operation.

export type Expr =
  | { kind: "var"; name: string } // x
  | { kind: "lam"; binder: string; body: Expr } // fun x => body
  | { kind: "app"; fn: Expr; arg: Expr }; // fn arg

export const v = (name: string): Expr => ({ kind: "var", name });
export const lam = (binder: string, body: Expr): Expr => ({ kind: "lam", binder, body });
export const app = (fn: Expr, ...args: Expr[]): Expr => args.reduce<Expr>((f, arg) => ({ kind: "app", fn: f, arg }), fn);

export function show(e: Expr): string {
  switch (e.kind) {
    case "var":
      return e.name;
    case "lam":
      return `(fun ${e.binder} => ${show(e.body)})`;
    case "app":
      return `(${show(e.fn)} ${show(e.arg)})`;
  }
}

// A variable occurrence is free when no enclosing `fun` binds its name.
export function freeVars(e: Expr): Set<string> {
  switch (e.kind) {
    case "var":
      return new Set([e.name]);
    case "lam": {
      const inner = freeVars(e.body);
      inner.delete(e.binder);
      return inner;
    }
    case "app":
      return new Set([...freeVars(e.fn), ...freeVars(e.arg)]);
  }
}

// A name built from `base` that is not in use: x1, or x2 if x1 is taken.
function freshName(base: string, used: Set<string>): string {
  let i = 1;
  while (used.has(`${base}${i}`)) i++;
  return `${base}${i}`;
}

// e[a/x]: replace every FREE occurrence of x in e by a.
export function subst(e: Expr, x: string, a: Expr): Expr {
  switch (e.kind) {
    case "var":
      return e.name === x ? a : e;
    case "app":
      return app(subst(e.fn, x, a), subst(e.arg, x, a));
    case "lam": {
      if (e.binder === x) return e; // x is rebound here: nothing inside is free
      if (freeVars(a).has(e.binder)) {
        // The trap: `a` mentions this binder's name. Rename the binder first.
        const y = freshName(e.binder, new Set([...freeVars(a), ...freeVars(e.body), x]));
        return lam(y, subst(subst(e.body, e.binder, v(y)), x, a));
      }
      return lam(e.binder, subst(e.body, x, a));
    }
  }
}

// One beta step, leftmost-outermost. null means: no redex left.
export function step(e: Expr): Expr | null {
  switch (e.kind) {
    case "var":
      return null;
    case "lam": {
      const body = step(e.body);
      return body === null ? null : lam(e.binder, body);
    }
    case "app": {
      if (e.fn.kind === "lam") return subst(e.fn.body, e.fn.binder, e.arg); // beta
      const fn = step(e.fn);
      if (fn !== null) return app(fn, e.arg);
      const arg = step(e.arg);
      return arg === null ? null : app(e.fn, arg);
    }
  }
}

// Run: step until nothing steps. A cap, because some terms never stop.
export function normalize(e: Expr, cap = 1000): string {
  for (let i = 0; i < cap; i++) {
    const next = step(e);
    if (next === null) return show(e);
    e = next;
  }
  return `(still stepping after ${cap} steps)`;
}
