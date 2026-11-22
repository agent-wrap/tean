// The kernel, complete: chapters 4 to 9 in one file.
// infer and defEq are chapter 7's. Inductive types, the derived recursor
// and iota are chapters 8 and 9.

import { type Expr, type Binder, bvar, v, sort, c, app, lift, instantiate, Pis, spine, show, refuse } from "./terms.ts";

// ---------------------------------------------------------------------
// The environment
// ---------------------------------------------------------------------

export interface Ctor {
  name: string;
  fields: Binder[]; // may mention the parameters and earlier fields
  indices?: Expr[]; // what the result's indices are, for this constructor
}
export interface Inductive {
  name: string;
  params: Binder[]; // fixed across the whole declaration
  indices: Binder[]; // may differ per constructor
  level: number; // the type lives in Sort level
  ctors: Ctor[];
}
type Decl =
  | { kind: "axiom"; type: Expr }
  | { kind: "def"; type: Expr; value: Expr }
  | { kind: "rec"; ind: Inductive };

export const env = new Map<string, Decl>();

// Every check that can be switched off, for chapter 11. Leave them on.
export const rules = { checkArg: true, positivity: true, universe: true, proofIrrelevance: true, eta: true };

// Types of free variables, while a telescope is open (chapter 8).
const locals = new Map<string, Expr>();

// ---------------------------------------------------------------------
// whnf: reduce the head until it stops (chapter 6, plus iota)
// ---------------------------------------------------------------------

export function whnf(e: Expr): Expr {
  const [head, args] = spine(e);
  if (head.kind === "lam" && args[0] !== undefined) {
    return whnf(app(instantiate(head.body, args[0]), ...args.slice(1))); // beta
  }
  if (head.kind === "const") {
    const d = env.get(head.name);
    if (d?.kind === "def") return whnf(app(d.value, ...args)); // delta
    if (d?.kind === "rec") {
      const next = iota(d.ind, head, args);
      if (next !== null) return whnf(next);
    }
  }
  return e;
}

// ---------------------------------------------------------------------
// infer: what type does this term have?
// ---------------------------------------------------------------------

const imax = (l1: number, l2: number): number => (l2 === 0 ? 0 : Math.max(l1, l2));

export function ensureSort(type: Expr, scope: string[] = []): number {
  const w = whnf(type);
  return w.kind === "sort" ? w.level : refuse(`${show(type, scope)} is not a sort, so its member is not a type`);
}

// Binder names, outermost first, kept only so that a refusal can print
// a variable by its name. binderNames[d] is the binder at depth d.
const binderNames: string[] = [];
const scopeOf = (ctx: Expr[]): string[] => binderNames.slice(0, ctx.length).reverse();
function under(b: { name?: string; type: Expr; body: Expr }, ctx: Expr[]): Expr {
  binderNames[ctx.length] = b.name ?? "x";
  return infer(b.body, [b.type, ...ctx]);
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
      return locals.get(e.name) ?? refuse(`${e.name} is a free variable`);
    case "const":
      return typeOfConst(e.name, e.level);
    case "pi": {
      const l1 = ensureSort(infer(e.type, ctx), scopeOf(ctx));
      const l2 = ensureSort(under(e, ctx), scopeOf(ctx));
      return sort(imax(l1, l2));
    }
    case "lam": {
      ensureSort(infer(e.type, ctx), scopeOf(ctx));
      return { ...e, kind: "pi", body: under(e, ctx) };
    }
    case "app": {
      const fnType = whnf(infer(e.fn, ctx));
      const scope = scopeOf(ctx);
      if (fnType.kind !== "pi") return refuse(`${show(e.fn, scope)} is not a function`);
      const argType = infer(e.arg, ctx);
      if (rules.checkArg && !defEq(argType, fnType.type, ctx)) {
        return refuse(`argument ${show(e.arg, scope)} has type ${show(argType, scope)}, function wants ${show(fnType.type, scope)}`);
      }
      return instantiate(fnType.body, e.arg);
    }
  }
}

function typeOfConst(name: string, level?: number): Expr {
  const d = env.get(name);
  if (d === undefined) return refuse(`${name} is not in the environment`);
  if (d.kind !== "rec") return d.type;
  const u = level ?? 0;
  if (u > 0 && !eliminatesAnywhere(d.ind)) return refuse(`${name} may only build proofs: ${d.ind.name} is a proposition with real alternatives`);
  return recursorType(d.ind, u);
}

// ---------------------------------------------------------------------
// defEq: are these two terms equal, up to computation?
// ---------------------------------------------------------------------

export function defEq(a: Expr, b: Expr, ctx: Expr[] = []): boolean {
  if (a === b) return true;
  const x = whnf(a);
  const y = whnf(b);
  if (sameShape(x, y, ctx)) return true;
  // eta: f equals fun x => f x
  if (rules.eta && x.kind === "lam" && y.kind !== "lam") return defEq(x.body, app(lift(y, 0, 1), bvar(0)), [x.type, ...ctx]);
  if (rules.eta && y.kind === "lam" && x.kind !== "lam") return defEq(app(lift(x, 0, 1), bvar(0)), y.body, [y.type, ...ctx]);
  // proof irrelevance: two proofs of one proposition are equal
  if (rules.proofIrrelevance) {
    const p = proposition(x, ctx);
    const q = proposition(y, ctx);
    if (p !== null && q !== null) return defEq(p, q, ctx);
  }
  return false;
}

function sameShape(x: Expr, y: Expr, ctx: Expr[]): boolean {
  if (x.kind === "sort" && y.kind === "sort") return x.level === y.level;
  if (x.kind === "bvar" && y.kind === "bvar") return x.idx === y.idx;
  if (x.kind === "fvar" && y.kind === "fvar") return x.name === y.name;
  if (x.kind === "const" && y.kind === "const") return x.name === y.name && (x.level ?? 0) === (y.level ?? 0);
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

// ---------------------------------------------------------------------
// Declarations: the only way into the environment
// ---------------------------------------------------------------------

function fresh(name: string): void {
  if (env.has(name)) refuse(`${name} is already declared`);
}

export function addAxiom(name: string, type: Expr): void {
  fresh(name);
  ensureSort(infer(type));
  env.set(name, { kind: "axiom", type });
}

export function addDef(name: string, type: Expr, value: Expr): void {
  fresh(name);
  ensureSort(infer(type));
  const actual = infer(value);
  if (!defEq(actual, type)) refuse(`${name} is stated as ${show(type)} but its value has type ${show(actual)}`);
  env.set(name, { kind: "def", type, value });
}

// A theorem is a definition whose type is a proposition.
export function addTheorem(name: string, statement: Expr, proof: Expr): void {
  if (ensureSort(infer(statement)) !== 0) refuse(`${name}: ${show(statement)} is not a proposition`);
  addDef(name, statement, proof);
}

// ---------------------------------------------------------------------
// Inductive types (chapter 8)
// ---------------------------------------------------------------------

const names = (bs: Binder[]): Expr[] => bs.map(([n]) => v(n));

// Open a telescope: check each type and record it, so later ones may
// mention earlier names. Returns each binder's universe level.
function open(binders: Binder[]): number[] {
  return binders.map(([n, t]) => {
    const level = ensureSort(infer(t));
    locals.set(n, t);
    return level;
  });
}

const headIs = (e: Expr, name: string): boolean => {
  const [h] = spine(e);
  return h.kind === "const" && h.name === name;
};

function mentionsConst(e: Expr, name: string): boolean {
  switch (e.kind) {
    case "const":
      return e.name === name;
    case "app":
      return mentionsConst(e.fn, name) || mentionsConst(e.arg, name);
    case "lam":
    case "pi":
      return mentionsConst(e.type, name) || mentionsConst(e.body, name);
    default:
      return false;
  }
}

// Strict positivity: the new type may be what a field finally returns,
// never something a field takes as input.
function positive(fieldType: Expr, name: string): boolean {
  if (!mentionsConst(fieldType, name)) return true;
  if (fieldType.kind === "pi") return !mentionsConst(fieldType.type, name) && positive(fieldType.body, name);
  return headIs(fieldType, name) && spine(fieldType)[1].every((a) => !mentionsConst(a, name));
}

export function addInductive(ind: Inductive): void {
  fresh(ind.name);
  const self = app(c(ind.name), ...names(ind.params));
  try {
    // The type itself: (params) -> (indices) -> Sort level.
    open(ind.params);
    open(ind.indices);
    env.set(ind.name, { kind: "axiom", type: Pis([...ind.params, ...ind.indices], sort(ind.level)) });
    ind.indices.forEach(([n]) => locals.delete(n));

    for (const ctor of ind.ctors) {
      fresh(ctor.name);
      for (const [f, t] of ctor.fields) {
        if (rules.positivity && !positive(t, ind.name)) refuse(`${ctor.name}: field ${f} : ${show(t)} takes ${ind.name} as input`);
      }
      const levels = open(ctor.fields);
      if (rules.universe && ind.level > 0 && levels.some((l) => l > ind.level)) {
        refuse(`${ctor.name}: a field lives in a higher universe than ${ind.name}`);
      }
      const result = app(self, ...(ctor.indices ?? []));
      ensureSort(infer(result)); // the indices are well typed
      ctor.fields.forEach(([n]) => locals.delete(n));
      env.set(ctor.name, { kind: "axiom", type: Pis([...ind.params, ...ctor.fields], result) });
    }
  } catch (err) {
    [ind.name, ...ind.ctors.map((k) => k.name)].forEach((n) => env.delete(n));
    throw err;
  } finally {
    locals.clear();
  }
  // The kernel answers with a recursor it derived itself, and checks its
  // own work: the derived type must be a type.
  env.set(`${ind.name}.rec`, { kind: "rec", ind });
  ensureSort(infer(recursorType(ind, 1)));
}

// ---------------------------------------------------------------------
// The recursor: derived from the declaration (chapter 9)
// ---------------------------------------------------------------------

// A proposition may compute data only if it has nothing to tell apart.
const eliminatesAnywhere = (ind: Inductive): boolean =>
  ind.level > 0 || ind.ctors.length === 0 || (ind.ctors.length === 1 && ind.ctors[0]?.fields.length === 0);

// The fields of a constructor that are themselves members of the type.
const recursiveFields = (ind: Inductive, ctor: Ctor): Binder[] => ctor.fields.filter(([, t]) => headIs(t, ind.name));

const indexArgs = (ind: Inductive, type: Expr): Expr[] => spine(type)[1].slice(ind.params.length);

export function recursorType(ind: Inductive, u: number): Expr {
  const self = app(c(ind.name), ...names(ind.params));
  const C = v("C");
  const major: Binder = ["t", app(self, ...names(ind.indices))];
  // The motive: what is being built or proved, for each member.
  const motive = Pis([...ind.indices, major], sort(u));
  // One minor premise per constructor: its fields, then one induction
  // hypothesis per recursive field, give the motive at that constructor.
  const minors: Binder[] = ind.ctors.map((ctor) => {
    const hyps: Binder[] = recursiveFields(ind, ctor).map(([f, t]) => [`ih_${f}`, app(C, ...indexArgs(ind, t), v(f))]);
    const built = app(c(ctor.name), ...names(ind.params), ...names(ctor.fields));
    return [`on_${ctor.name}`, Pis([...ctor.fields, ...hyps], app(C, ...(ctor.indices ?? []), built))];
  });
  return Pis([...ind.params, ["C", motive], ...minors, ...ind.indices, major], app(C, ...names(ind.indices), v("t")));
}

function substNames(e: Expr, map: Map<string, Expr>): Expr {
  switch (e.kind) {
    case "fvar":
      return map.get(e.name) ?? e;
    case "app":
      return app(substNames(e.fn, map), substNames(e.arg, map));
    case "lam":
    case "pi":
      return { ...e, type: substNames(e.type, map), body: substNames(e.body, map) };
    default:
      return e;
  }
}

// iota: a recursor applied to a constructor picks that constructor's
// minor premise, and recurses on the recursive fields.
function iota(ind: Inductive, rec: Expr, args: Expr[]): Expr | null {
  const np = ind.params.length;
  const nc = ind.ctors.length;
  const majorAt = np + 1 + nc + ind.indices.length;
  const majorArg = args[majorAt];
  if (majorArg === undefined) return null;
  const [head, ctorArgs] = spine(whnf(majorArg));
  const which = head.kind === "const" ? ind.ctors.findIndex((k) => k.name === head.name) : -1;
  const ctor = ind.ctors[which];
  const minor = args[np + 1 + which];
  if (ctor === undefined || minor === undefined) return null; // stuck: the major premise is not a constructor
  const shared = args.slice(0, np + 1 + nc); // params, motive, minors
  const fields = ctorArgs.slice(np);
  const actual = new Map<string, Expr>();
  ind.params.forEach(([n], i) => actual.set(n, args[i] ?? v(n)));
  ctor.fields.forEach(([n], i) => actual.set(n, fields[i] ?? v(n)));
  const hyps = recursiveFields(ind, ctor).map(([f, t]) =>
    app(rec, ...shared, ...indexArgs(ind, t).map((x) => substNames(x, actual)), actual.get(f) ?? v(f)),
  );
  return app(minor, ...fields, ...hyps, ...args.slice(majorAt + 1));
}
