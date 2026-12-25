import { v, c, app, Type, Pi, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

const Nat = c("Nat");
addAxiom("Nat", Type);
addAxiom("zero", Nat);
addAxiom("succ", arrow(Nat, Nat));
addAxiom("add", arrow(Nat, arrow(Nat, Nat)));
addAxiom("Vec", arrow(Nat, Type));
addAxiom("zeros", Pi("n", Nat, app(c("Vec"), v("n"))));
addAxiom("first2", arrow(app(c("Vec"), app(c("succ"), app(c("succ"), c("zero")))), Nat)); // wants a Vec 2

const one = app(c("succ"), c("zero"));
const two = app(c("succ"), one);
attempt("first2 (zeros 2)", () => infer(app(c("first2"), app(c("zeros"), two))));
attempt("first2 (zeros (1 + 1))", () => infer(app(c("first2"), app(c("zeros"), app(c("add"), one, one)))));
