import { v, c, app, Type, Pi, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

const Nat = c("Nat");
addAxiom("Nat", Type);
addAxiom("zero", Nat);
addAxiom("succ", arrow(Nat, Nat));

// Vec n: lists of exactly n items. A type that takes a VALUE.
addAxiom("Vec", arrow(Nat, Type));
// zeros n builds a list of n zeros. Its result type mentions its argument.
addAxiom("zeros", Pi("n", Nat, app(c("Vec"), v("n"))));
// head needs a list with at least one item: length succ n, for some n.
addAxiom("head", Pi("n", Nat, arrow(app(c("Vec"), app(c("succ"), v("n"))), Nat)));

const one = app(c("succ"), c("zero"));
attempt("zeros", () => infer(c("zeros")));
attempt("zeros one", () => infer(app(c("zeros"), one)));
attempt("head zero (zeros one)", () => infer(app(c("head"), c("zero"), app(c("zeros"), one))));
attempt("head zero (zeros zero)", () => infer(app(c("head"), c("zero"), app(c("zeros"), c("zero")))));
