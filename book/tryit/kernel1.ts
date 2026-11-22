// The kernel after chapters 4 and 5: one grammar for terms and types,
// and equality that only compares trees.

import { type Expr, sort, lift, instantiate, show, refuse } from "./terms.ts";

// The environment: every name checked so far, with its type.
export const env = new Map<string, Expr>();

// Two terms are equal when they are the same tree. Chapter 7 replaces this.
export function sameTree(a: Expr, b: Expr): boolean {
  if (a.kind === "sort" && b.kind === "sort") return a.level === b.level;
  if (a.kind === "bvar" && b.kind === "bvar") return a.idx === b.idx;
  if (a.kind === "fvar" && b.kind === "fvar") return a.name === b.name;
  if (a.kind === "const" && b.kind === "const") return a.name === b.name;
  if (a.kind === "app" && b.kind === "app") return sameTree(a.fn, b.fn) && sameTree(a.arg, b.arg);
  if ((a.kind === "lam" && b.kind === "lam") || (a.kind === "pi" && b.kind === "pi")) {
    return sameTree(a.type, b.type) && sameTree(a.body, b.body);
  }
  return false;
}

// The level of a function type. A family of propositions is a proposition.
export const imax = (l1: number, l2: number): number => (l2 === 0 ? 0 : Math.max(l1, l2));

// A term is a type when its own type is a sort. Returns that sort's level.
export function ensureSort(type: Expr): number {
  return type.kind === "sort" ? type.level : refuse(`${show(type)} is not a sort`);
}

// ctx[i] is the type of #i, as written at its binder.
export function infer(e: Expr, ctx: Expr[] = []): Expr {
  switch (e.kind) {
    case "sort":
      return sort(e.level + 1); // SORT: the ladder
    case "bvar": {
      const t = ctx[e.idx]; // VAR: look it up, and lift it to where we are
      return t === undefined ? refuse(`#${e.idx} is not in scope`) : lift(t, 0, e.idx + 1);
    }
    case "fvar":
      return refuse(`${e.name} is a free variable`);
    case "const":
      return env.get(e.name) ?? refuse(`${e.name} is not in the environment`); // CONST
    case "pi": {
      const l1 = ensureSort(infer(e.type, ctx)); // PI: both halves are types
      const l2 = ensureSort(infer(e.body, [e.type, ...ctx]));
      return sort(imax(l1, l2));
    }
    case "lam": {
      ensureSort(infer(e.type, ctx)); // LAM: the result is a pi
      return { ...e, kind: "pi", body: infer(e.body, [e.type, ...ctx]) };
    }
    case "app": {
      const fnType = infer(e.fn, ctx); // APP
      if (fnType.kind !== "pi") return refuse(`${show(e.fn)} is not a function`);
      const argType = infer(e.arg, ctx);
      if (!sameTree(argType, fnType.type)) {
        return refuse(`argument ${show(e.arg)} has type ${show(argType)}, function wants ${show(fnType.type)}`);
      }
      return instantiate(fnType.body, e.arg); // the argument goes INTO the type
    }
  }
}

// Declare a name with a type and no value: an assumption.
export function addAxiom(name: string, type: Expr): void {
  if (env.has(name)) refuse(`${name} is already declared`);
  ensureSort(infer(type));
  env.set(name, type);
}
