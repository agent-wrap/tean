import { type Expr, c, app, Prop, arrow, attempt } from "./terms.ts";
import { infer, addAxiom, addDef, addTheorem } from "./kernel2.ts";
import { Nat, zero, succ } from "./nat-axioms.ts";

attempt("def four", () => addDef("four", Nat, app(c("add2"), c("two"))));
attempt("def bad : Nat := succ", () => addDef("bad", Nat, c("succ")));
attempt("def two (again)", () => addDef("two", Nat, zero));

// Even n: "n is even", as a bare predicate with two assumed facts.
const Even = (n: Expr): Expr => app(c("Even"), n);
addAxiom("Even", arrow(Nat, Prop));
addAxiom("even_zero", Even(zero));
addAxiom("even_step", arrow(Even(zero), Even(succ(succ(zero)))));

// The stated type says `two`. The proof's type says `succ (succ zero)`.
attempt("theorem even_two", () => addTheorem("even_two", Even(c("two")), app(c("even_step"), c("even_zero"))));
attempt("theorem oops : Nat", () => addTheorem("oops", Nat, zero));
attempt("even_two", () => infer(c("even_two")));
