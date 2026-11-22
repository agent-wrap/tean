// Chapter 2 — Variables without names. An index counts binders outward.

export type Expr =
  | { kind: "bvar"; idx: number } // bound variable: #0 is the nearest binder
  | { kind: "fvar"; name: string } // free variable: bound by nothing in the term
  | { kind: "app"; fn: Expr; arg: Expr }
  | { kind: "lam"; body: Expr }; // the binder has no name

export const bvar = (idx: number): Expr => ({ kind: "bvar", idx });
export const fvar = (name: string): Expr => ({ kind: "fvar", name });
export const lam = (body: Expr): Expr => ({ kind: "lam", body });
export const app = (fn: Expr, ...args: Expr[]): Expr => args.reduce<Expr>((f, arg) => ({ kind: "app", fn: f, arg }), fn);

export function show(e: Expr): string {
  switch (e.kind) {
    case "bvar":
      return `#${e.idx}`;
    case "fvar":
      return e.name;
    case "app":
      return `(${show(e.fn)} ${show(e.arg)})`;
    case "lam":
      return `(fun => ${show(e.body)})`;
  }
}

// Add `amount` to every index that points outside the term.
// `start` is how many binders of the term itself we are under.
export function lift(e: Expr, start: number, amount: number): Expr {
  switch (e.kind) {
    case "bvar":
      return e.idx >= start ? bvar(e.idx + amount) : e;
    case "fvar":
      return e;
    case "app":
      return app(lift(e.fn, start, amount), lift(e.arg, start, amount));
    case "lam":
      return lam(lift(e.body, start + 1, amount));
  }
}

// Replace #0 by `a`, and renumber what pointed past the removed binder.
export function instantiate(e: Expr, a: Expr, depth = 0): Expr {
  switch (e.kind) {
    case "bvar":
      if (e.idx === depth) return lift(a, 0, depth); // `a` moved under `depth` binders
      return e.idx > depth ? bvar(e.idx - 1) : e;
    case "fvar":
      return e;
    case "app":
      return app(instantiate(e.fn, a, depth), instantiate(e.arg, a, depth));
    case "lam":
      return lam(instantiate(e.body, a, depth + 1));
  }
}

// Chapter 1's interpreter. Beta is instantiate, and nothing renames.
export function step(e: Expr): Expr | null {
  switch (e.kind) {
    case "bvar":
    case "fvar":
      return null;
    case "lam": {
      const body = step(e.body);
      return body === null ? null : lam(body);
    }
    case "app": {
      if (e.fn.kind === "lam") return instantiate(e.fn.body, e.arg); // beta
      const fn = step(e.fn);
      if (fn !== null) return app(fn, e.arg);
      const arg = step(e.arg);
      return arg === null ? null : app(e.fn, arg);
    }
  }
}

export function normalize(e: Expr, cap = 1000): string {
  for (let i = 0; i < cap; i++) {
    const next = step(e);
    if (next === null) return show(e);
    e = next;
  }
  return `(still stepping after ${cap} steps)`;
}
