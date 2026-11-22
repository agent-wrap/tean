import { v, c, app, Prop, Type, Pi, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

addAxiom("Nat", Type);
addAxiom("Eq", arrow(c("Nat"), arrow(c("Nat"), Prop))); // Eq a b: "a equals b"

// A statement about every number.
attempt("(n : Nat) -> Eq n n", () => infer(Pi("n", c("Nat"), app(c("Eq"), v("n"), v("n")))));
// A statement about every statement.
attempt("(p : Prop) -> p -> p", () => infer(Pi("p", Prop, arrow(v("p"), v("p")))));
// Not a statement: a type of functions.
attempt("Nat -> Nat", () => infer(arrow(c("Nat"), c("Nat"))));
attempt("(A : Type) -> A -> A", () => infer(Pi("A", Type, arrow(v("A"), v("A")))));
