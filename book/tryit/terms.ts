// The grammar from chapter 4 on, and chapter 2's moves over it.
// Every kernel file imports this one. Nothing here checks anything.

export type Expr =
  | { kind: "bvar"; idx: number } // #0 is the nearest binder (chapter 2)
  | { kind: "fvar"; name: string } // a name bound by nothing in the term
  | { kind: "sort"; level: number } // Sort 0 is Prop, Sort 1 is Type
  | { kind: "const"; name: string; level?: number } // something the environment has checked
  | { kind: "app"; fn: Expr; arg: Expr }
  | { kind: "lam"; name?: string; type: Expr; body: Expr } // fun x : type => body
  | { kind: "pi"; name?: string; type: Expr; body: Expr }; // (x : type) -> body

export const bvar = (idx: number): Expr => ({ kind: "bvar", idx });
export const v = (name: string): Expr => ({ kind: "fvar", name });
export const sort = (level: number): Expr => ({ kind: "sort", level });
export const Prop = sort(0);
export const Type = sort(1);
export const c = (name: string, level?: number): Expr =>
  level === undefined ? { kind: "const", name } : { kind: "const", name, level };
export const app = (fn: Expr, ...args: Expr[]): Expr => args.reduce<Expr>((f, arg) => ({ kind: "app", fn: f, arg }), fn);

// Raise every index that points outside the term (chapter 2).
export function lift(e: Expr, start: number, amount: number): Expr {
  switch (e.kind) {
    case "bvar":
      return e.idx >= start ? bvar(e.idx + amount) : e;
    case "app":
      return app(lift(e.fn, start, amount), lift(e.arg, start, amount));
    case "lam":
    case "pi":
      return { ...e, type: lift(e.type, start, amount), body: lift(e.body, start + 1, amount) };
    default:
      return e;
  }
}

// Replace #0 by `a` and renumber what pointed past it (chapter 2).
export function instantiate(e: Expr, a: Expr, depth = 0): Expr {
  switch (e.kind) {
    case "bvar":
      if (e.idx === depth) return lift(a, 0, depth);
      return e.idx > depth ? bvar(e.idx - 1) : e;
    case "app":
      return app(instantiate(e.fn, a, depth), instantiate(e.arg, a, depth));
    case "lam":
    case "pi":
      return { ...e, type: instantiate(e.type, a, depth), body: instantiate(e.body, a, depth + 1) };
    default:
      return e;
  }
}

// The reverse: turn the free variable `name` into the index of a binder
// about to be wrapped around `e`.
export function abstract(e: Expr, name: string, depth = 0): Expr {
  switch (e.kind) {
    case "fvar":
      return e.name === name ? bvar(depth) : e;
    case "bvar":
      return e.idx >= depth ? bvar(e.idx + 1) : e;
    case "app":
      return app(abstract(e.fn, name, depth), abstract(e.arg, name, depth));
    case "lam":
    case "pi":
      return { ...e, type: abstract(e.type, name, depth), body: abstract(e.body, name, depth + 1) };
    default:
      return e;
  }
}

// Write with names, store with indices.
//   Lam("x", T, body)  is  fun x : T => body
//   Pi("x", T, body)   is  (x : T) -> body
//   arrow(A, B)        is  A -> B, the pi whose body ignores its argument
// The name is kept on the binder for printing. Nothing else reads it.
export const Lam = (name: string, type: Expr, body: Expr): Expr => ({ kind: "lam", name, type, body: abstract(body, name) });
export const Pi = (name: string, type: Expr, body: Expr): Expr => ({ kind: "pi", name, type, body: abstract(body, name) });
export const arrow = (from: Expr, to: Expr): Expr => ({ kind: "pi", type: from, body: lift(to, 0, 1) });

// A binder list where each type may mention the names before it.
export type Binder = [name: string, type: Expr];
export const Pis = (binders: Binder[], body: Expr): Expr => binders.reduceRight((acc, [n, t]) => Pi(n, t, acc), body);

// f a b c  ->  [f, [a, b, c]]
export function spine(e: Expr): [Expr, Expr[]] {
  const args: Expr[] = [];
  while (e.kind === "app") {
    args.unshift(e.arg);
    e = e.fn;
  }
  return [e, args];
}

export function mentions(e: Expr, idx: number): boolean {
  switch (e.kind) {
    case "bvar":
      return e.idx === idx;
    case "app":
      return mentions(e.fn, idx) || mentions(e.arg, idx);
    case "lam":
    case "pi":
      return mentions(e.type, idx) || mentions(e.body, idx + 1);
    default:
      return false;
  }
}

// Print a term the way the kernel stores it: indices, no names.
export function showIndices(e: Expr, nested = false): string {
  const wrap = (s: string): string => (nested ? `(${s})` : s);
  switch (e.kind) {
    case "bvar":
      return `#${e.idx}`;
    case "app":
      return wrap(`${showIndices(e.fn, e.fn.kind !== "app")} ${showIndices(e.arg, true)}`);
    case "lam":
      return wrap(`fun : ${showIndices(e.type)} => ${showIndices(e.body)}`);
    case "pi":
      return wrap(`(: ${showIndices(e.type)}) -> ${showIndices(e.body)}`);
    default:
      return show(e);
  }
}

// Printing options. nat.ts turns `numerals` on, so that from chapter 8
// succ (succ zero) prints as 2. The kernel never sees the difference.
export const display = { numerals: false };

function numeral(e: Expr): number | null {
  if (e.kind === "const" && e.name === "zero") return 0;
  if (e.kind !== "app" || e.fn.kind !== "const" || e.fn.name !== "succ") return null;
  const inner = numeral(e.arg);
  return inner === null ? null : inner + 1;
}

// Print a term for reading: each index becomes its binder's name.
export function show(e: Expr, scope: string[] = [], nested = false): string {
  const wrap = (s: string): string => (nested ? `(${s})` : s);
  const digits = display.numerals ? numeral(e) : null;
  if (digits !== null) return String(digits);
  const pick = (hint = "x"): string => {
    let name = hint;
    for (let i = 1; scope.includes(name); i++) name = `${hint}${i}`;
    return name;
  };
  switch (e.kind) {
    case "bvar":
      return scope[e.idx] ?? `#${e.idx - scope.length}`;
    case "fvar":
      return e.name;
    case "sort":
      return e.level === 0 ? "Prop" : e.level === 1 ? "Type" : `Sort ${e.level}`;
    case "const":
      return e.name;
    case "app": {
      const [head, args] = spine(e);
      return wrap([head, ...args].map((x) => show(x, scope, true)).join(" "));
    }
    case "lam": {
      const name = pick(e.name);
      return wrap(`fun ${name} : ${show(e.type, scope)} => ${show(e.body, [name, ...scope])}`);
    }
    case "pi": {
      if (!mentions(e.body, 0)) return wrap(`${show(e.type, scope, true)} -> ${show(e.body, ["_", ...scope])}`);
      const name = pick(e.name);
      return wrap(`(${name} : ${show(e.type, scope)}) -> ${show(e.body, [name, ...scope])}`);
    }
  }
}

// How a checker says no.
export class Refusal extends Error {}
export const refuse = (why: string): never => {
  throw new Refusal(why);
};

// Run one check and print the verdict on a line.
export function attempt(label: string, check: () => Expr | void): boolean {
  try {
    const result = check();
    console.log(`${label.padEnd(28)} : ${result === undefined ? "accepted" : show(result)}`);
    return true;
  } catch (err) {
    if (!(err instanceof Refusal)) throw err;
    console.log(`${label.padEnd(28)} : refused, ${err.message}`);
    return false;
  }
}
