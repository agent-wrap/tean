// The kernel after chapters 6 and 7: definitions, an interpreter, and
// equality up to computation.

import { type Expr, bvar, sort, app, lift, instantiate, spine, show, refuse } from "./terms.ts";

type Decl = { kind: "axiom"; type: Expr } | { kind: "def"; type: Expr; value: Expr };

export const env = new Map<string, Decl>();

// whnf: reduce the head until it stops, and not one node more.
export function whnf(e: Expr): Expr {
  const [head, args] = spine(e);
  if (head.kind === "lam" && args[0] !== undefined) {
    return whnf(app(instantiate(head.body, args[0]), ...args.slice(1))); // beta
  }
  if (head.kind === "const") {
    const d = env.get(head.name);
    if (d?.kind === "def") return whnf(app(d.value, ...args)); // delta: unfold a definition
  }
  return e;
}

const imax = (l1: number, l2: number): number => (l2 === 0 ? 0 : Math.max(l1, l2));

export function ensureSort(type: Expr): number {
  const w = whnf(type);
  return w.kind === "sort" ? w.level : refuse(`${show(type)} is not a sort`);
}

export function infer(e: Expr, ctx: Expr[] = []): Expr {
  switch (e.kind) {
    case "sort":
      return sort(e.level + 1);
    case "bvar": {
      const t = ctx[e.idx];
      return t === undefined ? refuse(`#${e.idx} is not in scope`) : lift(t, 0, e.idx + 1);
    }
    case "fvar":
      return refuse(`${e.name} is a free variable`);
    case "const":
      return env.get(e.name)?.type ?? refuse(`${e.name} is not in the environment`);
    case "pi": {
      const l1 = ensureSort(infer(e.type, ctx));
      const l2 = ensureSort(infer(e.body, [e.type, ...ctx]));
      return sort(imax(l1, l2));
    }
    case "lam": {
      ensureSort(infer(e.type, ctx));
      return { ...e, kind: "pi", body: infer(e.body, [e.type, ...ctx]) };
    }
    case "app": {
      const fnType = whnf(infer(e.fn, ctx));
      if (fnType.kind !== "pi") return refuse(`${show(e.fn)} is not a function`);
      const argType = infer(e.arg, ctx);
      if (!defEq(argType, fnType.type, ctx)) {
        return refuse(`argument ${show(e.arg)} has type ${show(argType)}, function wants ${show(fnType.type)}`);
      }
      return instantiate(fnType.body, e.arg);
    }
  }
}

// defEq: are these two terms equal, up to computation?
export function defEq(a: Expr, b: Expr, ctx: Expr[] = []): boolean {
  if (a === b) return true;
  const x = whnf(a);
  const y = whnf(b);
  if (sameShape(x, y, ctx)) return true;
  // eta: f equals fun x => f x
  if (x.kind === "lam" && y.kind !== "lam") return defEq(x.body, app(lift(y, 0, 1), bvar(0)), [x.type, ...ctx]);
  if (y.kind === "lam" && x.kind !== "lam") return defEq(app(lift(x, 0, 1), bvar(0)), y.body, [y.type, ...ctx]);
  // proof irrelevance: two proofs of one proposition are equal
  const p = proposition(x, ctx);
  const q = proposition(y, ctx);
  return p !== null && q !== null && defEq(p, q, ctx);
}

// Same node on both sides, and the parts are defEq.
function sameShape(x: Expr, y: Expr, ctx: Expr[]): boolean {
  if (x.kind === "sort" && y.kind === "sort") return x.level === y.level;
  if (x.kind === "bvar" && y.kind === "bvar") return x.idx === y.idx;
  if (x.kind === "fvar" && y.kind === "fvar") return x.name === y.name;
  if (x.kind === "const" && y.kind === "const") return x.name === y.name;
  if ((x.kind === "lam" && y.kind === "lam") || (x.kind === "pi" && y.kind === "pi")) {
    return defEq(x.type, y.type, ctx) && defEq(x.body, y.body, [x.type, ...ctx]);
  }
  if (x.kind === "app" && y.kind === "app") return defEq(x.fn, y.fn, ctx) && defEq(x.arg, y.arg, ctx);
  return false;
}

// If e is a proof, the proposition it proves. Otherwise null.
function proposition(e: Expr, ctx: Expr[]): Expr | null {
  try {
    const type = infer(e, ctx);
    return ensureSort(infer(type, ctx)) === 0 ? type : null;
  } catch {
    return null;
  }
}

// Declarations: the only way into the environment.
export function addAxiom(name: string, type: Expr): void {
  if (env.has(name)) refuse(`${name} is already declared`);
  ensureSort(infer(type));
  env.set(name, { kind: "axiom", type });
}

// A definition: the value must have the stated type.
export function addDef(name: string, type: Expr, value: Expr): void {
  if (env.has(name)) refuse(`${name} is already declared`);
  ensureSort(infer(type));
  const actual = infer(value);
  if (!defEq(actual, type)) refuse(`${name} is stated as ${show(type)} but its value has type ${show(actual)}`);
  env.set(name, { kind: "def", type, value });
}

// A theorem: a definition whose type is a proposition.
export function addTheorem(name: string, statement: Expr, proof: Expr): void {
  if (ensureSort(infer(statement)) !== 0) refuse(`${name}: ${show(statement)} is not a proposition`);
  addDef(name, statement, proof);
}
