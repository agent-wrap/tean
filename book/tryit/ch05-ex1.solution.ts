import { type Expr, v, c, app, Prop, Lam, Pi, arrow, show } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

// "P and Q", with one way to build it and two ways to use it.
const And = (p: Expr, q: Expr): Expr => app(c("And"), p, q);
addAxiom("And", arrow(Prop, arrow(Prop, Prop)));
addAxiom("both", Pi("P", Prop, Pi("Q", Prop, arrow(v("P"), arrow(v("Q"), And(v("P"), v("Q")))))));
addAxiom("left", Pi("P", Prop, Pi("Q", Prop, arrow(And(v("P"), v("Q")), v("P")))));
addAxiom("right", Pi("P", Prop, Pi("Q", Prop, arrow(And(v("P"), v("Q")), v("Q")))));
addAxiom("A", Prop);
addAxiom("B", Prop);
const A = c("A");
const B = c("B");

// Prove: And A B -> And B A.
// Given h, take it apart with left and right, rebuild with both.
// left A B h : A        right A B h : B        both B A ... ... : And B A
const swap: Expr = Lam("h", And(A, B), app(c("both"), B, A, app(c("right"), A, B, v("h")), app(c("left"), A, B, v("h"))));

const got = show(infer(swap));
console.log(got);
console.log(got === "(And A B) -> And B A" ? "✓ proved" : "✗ that is not a proof of And A B -> And B A");
