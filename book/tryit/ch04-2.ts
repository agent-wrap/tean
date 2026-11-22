import { v, c, app, Type, Lam, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

addAxiom("Nat", Type);
addAxiom("zero", c("Nat"));
addAxiom("succ", arrow(c("Nat"), c("Nat")));

attempt("zero", () => infer(c("zero")));
attempt("succ (succ zero)", () => infer(app(c("succ"), app(c("succ"), c("zero")))));
attempt("succ succ", () => infer(app(c("succ"), c("succ"))));

// In TypeScript: const id = <A,>(x: A): A => x
const id = Lam("A", Type, Lam("x", v("A"), v("x")));
attempt("id", () => infer(id));
attempt("id Nat", () => infer(app(id, c("Nat"))));
attempt("id Nat zero", () => infer(app(id, c("Nat"), c("zero"))));
