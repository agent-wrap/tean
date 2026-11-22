// Numbers as bare names, and two definitions over them. Chapters 6 and 7
// import this. Chapter 8 replaces the axioms with a real declaration.

import { type Expr, v, c, app, Type, Lam, arrow } from "./terms.ts";
import { addAxiom, addDef } from "./kernel2.ts";

export const Nat = c("Nat");
export const zero = c("zero");
export const succ = (n: Expr): Expr => app(c("succ"), n);
const NN = arrow(Nat, Nat);

addAxiom("Nat", Type);
addAxiom("zero", Nat);
addAxiom("succ", NN);

// two := succ (succ zero)
addDef("two", Nat, succ(succ(zero)));
// twice := fun f => fun x => f (f x)
addDef("twice", arrow(NN, NN), Lam("f", NN, Lam("x", Nat, app(v("f"), app(v("f"), v("x"))))));
// add2 := twice succ
addDef("add2", NN, app(c("twice"), c("succ")));
