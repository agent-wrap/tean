import { v, c, app, Type, Pi, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel2.ts";
import { Nat, zero, succ } from "./nat-axioms.ts";

addAxiom("Vec", arrow(Nat, Type));
addAxiom("zeros", Pi("n", Nat, app(c("Vec"), v("n"))));
addAxiom("first2", arrow(app(c("Vec"), succ(succ(zero))), Nat)); // wants a Vec 2

attempt("first2 (zeros 2)", () => infer(app(c("first2"), app(c("zeros"), succ(succ(zero))))));
attempt("first2 (zeros two)", () => infer(app(c("first2"), app(c("zeros"), c("two")))));
attempt("first2 (zeros (add2 zero))", () => infer(app(c("first2"), app(c("zeros"), app(c("add2"), zero)))));
attempt("first2 (zeros (add2 two))", () => infer(app(c("first2"), app(c("zeros"), app(c("add2"), c("two"))))));
