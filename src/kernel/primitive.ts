/**
 * What the kernel knows about `Nat` and `String` beyond the rules.
 *
 * A numeral is one node, not a tower of `Nat.succ`, and `Nat.add` on two
 * numerals is one bigint addition, not a recursion. Both shortcuts name
 * constants the FILE declares, so both must be earned: a file that says
 * `def Nat : Prop := False` would otherwise prove False with the numeral
 * 0, and a file whose `Nat.add` is not addition would have two answers to
 * one sum. The C++ kernel does not check this, because Lean ships its own
 * prelude; a checker that reads files cannot assume one
 * (docs/DIVERGENCES.md, T-LIT and RED-NAT).
 *
 *  - Numerals need `Nat` to be the inductive type with `zero` and `succ`.
 *  - Most operations are checked against the equations that define them,
 *    with variables for the arguments: `x + 0 = x` and
 *    `x + succ y = succ (x + y)` leave addition no freedom.
 *  - `div`, `mod`, `gcd` and `bitwise` recurse in a way that no short list
 *    of equations captures, so they must be Lean's own definitions, down
 *    to everything they mention. A digest identifies them.
 *
 * An operation that fails its check is not refused. It loses the
 * shortcut and unfolds like any other definition: slower, never wrong.
 * The equations are lean4lean's (Lean4Lean/Primitive.lean).
 */
import { Name } from "./name.ts";
import { Level, LevelKind } from "./level.ts";
import { type Expr, ExprKind, App, Const, Pi, Sort, exprEq, mkAppN } from "./expr.ts";
import { KernelError } from "./error.ts";
import type { Decl, Environment } from "./env.ts";
import { TypeChecker } from "./tc.ts";
import { sha256 } from "./sha256.ts";

const nat = Name.simple("Nat");
const NatC = new Const(nat, []);
const zero = new Const(nat.str("zero"), []);
const succ = (e: Expr): Expr => new App(new Const(nat.str("succ"), []), e);
const op = (s: string, ...args: Expr[]): Expr => mkAppN(new Const(nat.str(s), []), args);
const BoolC = new Const(Name.simple("Bool"), []);
const tru = new Const(Name.simple("Bool", "true"), []);
const fls = new Const(Name.simple("Bool", "false"), []);
const arrow = (...ts: Expr[]): Expr => ts.reduceRight((acc, t) => new Pi(Name.anonymous, "default", t, acc));
const one = succ(zero);
const two = succ(one);

/** `inductive Nat : Type | zero : Nat | succ : Nat → Nat`, and nothing else. */
function isLeanNat(env: Environment): boolean {
  const d = env.find(nat);
  if (d?.kind !== "induct" || d.isUnsafe || d.cv.lparams.length > 0) return false;
  if (!exprEq(d.cv.type, new Sort(Level.succRaw(Level.zero)))) return false;
  const [z, s] = d.ctors;
  if (d.ctors.length !== 2 || z !== nat.str("zero") || s !== nat.str("succ")) return false;
  return exprEq(env.get(z).cv.type, NatC) && exprEq(env.get(s).cv.type, arrow(NatC, NatC));
}

/** `x` and `y` are variables of type `Nat`; `value` is the definition's body. */
type Equations = (eq: (a: Expr, b: Expr) => boolean, x: Expr, y: Expr, value: Expr) => boolean;
interface Spec {
  type: Expr;
  /** Operations whose own shortcut must be on already. */
  needs: string[];
  equations: Equations;
}

const binary = arrow(NatC, NatC, NatC);
const predicate = arrow(NatC, NatC, BoolC);

/** `beq` and `ble` differ in one answer: whether 0 against x + 1 holds. */
const comparison = (name: string, zeroSucc: Expr): Spec => ({
  type: predicate,
  needs: [],
  equations: (eq, x, y) =>
    eq(op(name, zero, zero), tru) &&
    eq(op(name, zero, succ(x)), zeroSucc) &&
    eq(op(name, succ(x), zero), fls) &&
    eq(op(name, succ(x), succ(y)), op(name, x, y)),
});

/** `land`, `lor` and `xor` are `bitwise f`; the truth table of `f` says which. */
const bitwise = (table: (a: boolean, b: boolean) => boolean): Spec => ({
  type: binary,
  needs: ["bitwise"],
  equations: (eq, _x, _y, value) =>
    value.kind === ExprKind.App &&
    exprEq(value.fn, new Const(nat.str("bitwise"), [])) &&
    [true, false].every((a) =>
      [true, false].every((b) => eq(mkAppN(value.arg, [a ? tru : fls, b ? tru : fls]), table(a, b) ? tru : fls)),
    ),
});

const SPECS: Record<string, Spec> = {
  add: {
    type: binary,
    needs: [],
    equations: (eq, x, y) => eq(op("add", x, zero), x) && eq(op("add", x, succ(y)), succ(op("add", x, y))),
  },
  sub: {
    type: binary,
    needs: [],
    equations: (eq, x, y) =>
      eq(op("pred", zero), zero) &&
      eq(op("pred", succ(x)), x) &&
      eq(op("sub", x, zero), x) &&
      eq(op("sub", x, succ(y)), op("pred", op("sub", x, y))),
  },
  mul: {
    type: binary,
    needs: ["add"],
    equations: (eq, x, y) => eq(op("mul", x, zero), zero) && eq(op("mul", x, succ(y)), op("add", op("mul", x, y), x)),
  },
  pow: {
    type: binary,
    needs: ["mul"],
    equations: (eq, x, y) => eq(op("pow", x, zero), one) && eq(op("pow", x, succ(y)), op("mul", op("pow", x, y), x)),
  },
  beq: comparison("beq", fls),
  ble: comparison("ble", tru),
  land: bitwise((a, b) => a && b),
  lor: bitwise((a, b) => a || b),
  xor: bitwise((a, b) => a !== b),
  shiftLeft: {
    type: binary,
    needs: ["mul"],
    equations: (eq, x, y) =>
      eq(op("shiftLeft", x, zero), x) && eq(op("shiftLeft", x, succ(y)), op("shiftLeft", op("mul", two, x), y)),
  },
  shiftRight: {
    type: binary,
    needs: ["div"],
    equations: (eq, x, y) =>
      eq(op("shiftRight", x, zero), x) && eq(op("shiftRight", x, succ(y)), op("div", op("shiftRight", x, y), two)),
  },
};

/** Digests of Lean's own definitions, taken from official exports with
 *  scripts/primitive-digests.ts. These are Lean 4.34.1's. */
const DIGESTS: Record<string, readonly string[]> = {
  div: ["d556f3172df6a52188d2480cc0103ce1107df3c67ebdbef2626686c142bc590b"],
  mod: ["a235d87c24ac6a03a916a47ae4c74e248bf6bf4ab712da55437c4c0da18e6e1b"],
  gcd: ["2d0cd82b2ab60cf3b78b9487be624bd8a3413e6244ffe24e3da69a9a610b1248"],
  bitwise: ["5973c55ab69d7f3d08dab6fbc305335da30f676f1cc68b75bf0416450b9b4e9d"],
};

const levelText = (l: Level): string => {
  switch (l.kind) {
    case LevelKind.Zero:
      return "0";
    case LevelKind.Param:
      return `p${nameText(l.name!)}`;
    case LevelKind.Succ:
      return `s(${levelText(l.a!)})`;
    case LevelKind.Max:
      return `m(${levelText(l.a!)},${levelText(l.b!)})`;
    case LevelKind.IMax:
      return `i(${levelText(l.a!)},${levelText(l.b!)})`;
  }
};

/** A name as text that no other name shares: `a.b` is not `«a.b»`. */
function nameText(n: Name): string {
  if (n.parent === null) return "";
  return `${nameText(n.parent)}/${typeof n.part === "string" ? JSON.stringify(n.part) : String(n.part)}`;
}

/**
 * A definition and everything it mentions, as one digest. Binder names
 * and reducibility hints are left out, and so are the proofs of
 * theorems: two proofs of one statement are equal, so a proof cannot
 * change what an operation computes. Returns null when anything
 * mentioned is missing or unsafe.
 */
export function definitionDigest(env: Environment, root: Name): string | null {
  const texts = new Map<string, string>();
  const todo = [root];
  while (todo.length > 0) {
    const name = todo.pop()!;
    const key = nameText(name);
    if (texts.has(key)) continue;
    const d = env.find(name);
    if (d === undefined || (d.kind === "def" && d.safety !== "safe") || ("isUnsafe" in d && d.isUnsafe)) return null;

    // Number the distinct nodes in the order a walk finishes them, so the
    // text depends on the term and not on how the file shared it.
    const rows = new Map<string, number>();
    const seen = new Map<Expr, number>();
    const row = (e: Expr): number => {
      const done = seen.get(e);
      if (done !== undefined) return done;
      const text = ((): string => {
        switch (e.kind) {
          case ExprKind.BVar:
            return `#${e.idx}`;
          case ExprKind.Sort:
            return `S${levelText(e.level)}`;
          case ExprKind.Const:
            todo.push(e.name);
            return `C${nameText(e.name)}{${e.levels.map(levelText).join()}}`;
          case ExprKind.App:
            return `A${row(e.fn)},${row(e.arg)}`;
          case ExprKind.Lam:
            return `L${row(e.type)},${row(e.body)}`;
          case ExprKind.Pi:
            return `P${row(e.type)},${row(e.body)}`;
          case ExprKind.Let:
            return `D${row(e.type)},${row(e.value)},${row(e.body)}`;
          case ExprKind.Lit:
            return typeof e.val === "bigint" ? `N${e.val}` : `T${JSON.stringify(e.val)}`;
          case ExprKind.Proj:
            todo.push(e.structName);
            return `J${nameText(e.structName)},${e.idx},${row(e.struct)}`;
          case ExprKind.FVar:
            throw new KernelError("unreachable", "a declaration has a free variable");
        }
      })();
      const known = rows.get(text);
      const id = known ?? rows.size;
      if (known === undefined) rows.set(text, id);
      seen.set(e, id);
      return id;
    };

    const head: string[] = [d.kind, key, d.cv.lparams.map(nameText).join(), String(row(d.cv.type))];
    if (d.kind === "def") head.push(String(row(d.value)));
    if (d.kind === "induct") {
      head.push(String(d.numParams), d.ctors.map(nameText).join());
      todo.push(...d.all, ...d.ctors);
    }
    // The type of a constructor or recursor, with its inductive type,
    // determines the rest: the kernel derives both.
    if (d.kind === "ctor") todo.push(d.induct);
    if (d.kind === "rec") todo.push(...d.all);
    texts.set(key, `${head.join(" ")}\n${[...rows.keys()].join("\n")}`);
  }
  return sha256([...texts.keys()].sort().map((k) => texts.get(k)).join("\n\n"));
}

function passes(env: Environment, name: string, d: Extract<Decl, { kind: "def" }>): boolean {
  if (d.safety !== "safe" || d.cv.lparams.length > 0) return false;
  const digests = DIGESTS[name];
  if (digests !== undefined) {
    const digest = definitionDigest(env, d.cv.name);
    return digest !== null && digests.includes(digest);
  }
  const spec = SPECS[name];
  if (spec === undefined) return false;
  if (!exprEq(d.cv.type, spec.type) || !spec.needs.every((n) => env.nativeNatOps.has(nat.str(n)))) return false;
  const tc = new TypeChecker(env);
  const x = tc.lctx.mkLocalDecl(Name.simple("x"), NatC);
  const y = tc.lctx.mkLocalDecl(Name.simple("y"), NatC);
  try {
    return spec.equations((a, b) => tc.isDefEq(a, b), x, y, d.value);
  } catch {
    // A constant the equations mention is missing or has another type.
    // Whatever went wrong, the operation keeps its ordinary meaning.
    return false;
  }
}

/** Called after `d` has been checked and added: does it earn a shortcut? */
export function noteDeclaration(env: Environment, name: Name): void {
  if (name === nat) {
    env.natLiterals = isLeanNat(env);
    return;
  }
  if (name.parent !== nat || typeof name.part !== "string" || !env.natLiterals) return;
  const d = env.find(name);
  if (d?.kind === "def" && passes(env, name.part, d)) env.nativeNatOps.add(name);
}

/** The term a one-character string stands for. Every string is this
 *  shape, so if this one has type `String`, they all do. */
export function checkStringLiterals(env: Environment, expand: (s: string) => Expr): void {
  if (env.stringLiterals) return;
  const str = new Const(Name.simple("String"), []);
  let why = "it has another type";
  try {
    const tc = new TypeChecker(env);
    if (tc.isDefEq(tc.check(expand("a"), []), str)) {
      env.stringLiterals = true;
      return;
    }
  } catch (e) {
    why = e instanceof Error ? e.message : String(e);
  }
  throw new KernelError("literal", `a string literal needs Lean's \`String\`, \`List\` and \`Char\`: ${why}`);
}
