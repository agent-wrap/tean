// Equality, declared, and three facts about it (chapter 10).

import { type Expr, v, c, app, Type, Lam, Pi, arrow } from "./terms.ts";
import { addInductive, addTheorem } from "./kernel3.ts";
import { Nat } from "./nat.ts";

// Eq A a b: "a equals b", for a and b of type A. One constructor,
// refl A a : Eq A a a. There is no other way to build a proof.
addInductive({
  name: "Eq",
  params: [["A", Type], ["a", v("A")]],
  indices: [["b", v("A")]],
  level: 0, // a proposition
  ctors: [{ name: "refl", fields: [], indices: [v("a")] }],
});

// The book only compares numbers, so these fix A = Nat.
export const Eq = (a: Expr, b: Expr): Expr => app(c("Eq"), Nat, a, b);
export const refl = (a: Expr): Expr => app(c("refl"), Nat, a);

const NN = arrow(Nat, Nat);
const [f, a, b, x, h, h2] = ["f", "a", "b", "x", "h", "h2"].map(v) as [Expr, Expr, Expr, Expr, Expr, Expr];

// Eq.rec says: to prove something about every b equal to a, prove it for a.
const rewrite = (from: Expr, motive: Expr, base: Expr, to: Expr, proof: Expr): Expr =>
  app(c("Eq.rec", 0), Nat, from, motive, base, to, proof);

// congr: equal inputs give equal outputs.
addTheorem(
  "congr",
  Pi("f", NN, Pi("a", Nat, Pi("b", Nat, arrow(Eq(a, b), Eq(app(f, a), app(f, b)))))),
  Lam("f", NN, Lam("a", Nat, Lam("b", Nat, Lam("h", Eq(a, b),
    rewrite(a, Lam("x", Nat, Lam("_", Eq(a, x), Eq(app(f, a), app(f, x)))), refl(app(f, a)), b, h))))),
);

// symm: equality can be turned around.
addTheorem(
  "symm",
  Pi("a", Nat, Pi("b", Nat, arrow(Eq(a, b), Eq(b, a)))),
  Lam("a", Nat, Lam("b", Nat, Lam("h", Eq(a, b),
    rewrite(a, Lam("x", Nat, Lam("_", Eq(a, x), Eq(x, a))), refl(a), b, h)))),
);

// trans: equalities chain.
addTheorem(
  "trans",
  Pi("a", Nat, Pi("b", Nat, Pi("c", Nat, arrow(Eq(a, b), arrow(Eq(b, v("c")), Eq(a, v("c"))))))),
  Lam("a", Nat, Lam("b", Nat, Lam("c", Nat, Lam("h", Eq(a, b), Lam("h2", Eq(b, v("c")),
    rewrite(b, Lam("x", Nat, Lam("_", Eq(b, x), Eq(a, x))), h, v("c"), h2)))))),
);

export const congr = (fn: Expr, x1: Expr, x2: Expr, proof: Expr): Expr => app(c("congr"), fn, x1, x2, proof);
export const symm = (x1: Expr, x2: Expr, proof: Expr): Expr => app(c("symm"), x1, x2, proof);
export const trans = (x1: Expr, x2: Expr, x3: Expr, p1: Expr, p2: Expr): Expr => app(c("trans"), x1, x2, x3, p1, p2);
