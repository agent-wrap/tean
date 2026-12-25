import { v, c, app, Prop, Lam, Pi, arrow, show, attempt } from "./terms.ts";
import { infer, defEq, addAxiom, addInductive, addTheorem } from "./kernel3.ts";

const [P, Q] = [v("P"), v("Q")];
const And = app(c("And"), P, Q);

// Chapter 8's And: one constructor, holding a proof of P and one of Q.
addInductive({ name: "And", params: [["P", Prop], ["Q", Prop]], indices: [], level: 0, ctors: [{ name: "both", fields: [["p", P], ["q", Q]] }] });
console.log(`And.rec : ${show(infer(c("And.rec", 0)))}`);

// left: take the pair apart, keep the first half. No axiom needed.
attempt("theorem left", () =>
  addTheorem("left", Pi("P", Prop, Pi("Q", Prop, arrow(And, P))),
    Lam("P", Prop, Lam("Q", Prop, Lam("h", And,
      app(c("And.rec", 0), P, Q, Lam("_", And, P), Lam("p", P, Lam("q", Q, v("p"))), v("h")))))),
);

// Or: two constructors, so a proof of it hides which one was used.
addInductive({ name: "Or", params: [["P", Prop], ["Q", Prop]], indices: [], level: 0, ctors: [{ name: "inl", fields: [["p", P]] }, { name: "inr", fields: [["q", Q]] }] });
addAxiom("A", Prop);
addAxiom("a", c("A"));
const [first, second] = [app(c("inl"), c("A"), c("A"), c("a")), app(c("inr"), c("A"), c("A"), c("a"))];
console.log(`inl a == inr a : ${defEq(first, second)}`);
attempt("Or.rec into Prop", () => infer(app(c("Or.rec", 0), c("A"), c("A"))));
attempt("Or.rec into Type", () => infer(app(c("Or.rec", 1), c("A"), c("A"))));
