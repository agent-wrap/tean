import { type Expr, v, c, app, Lam } from "./terms.ts";
import { defEq } from "./kernel2.ts";
import { Nat, zero, succ } from "./nat-axioms.ts";

const eq = (label: string, a: Expr, b: Expr): void =>
  console.log(`${label.padEnd(46)} ${defEq(a, b)}`);

eq("add2 zero  ==  two", app(c("add2"), zero), c("two"));
eq("add2 zero  ==  succ zero", app(c("add2"), zero), succ(zero));
// Under a binder: whnf stops at each `fun`, defEq goes inside.
eq("fun x => add2 x  ==  fun x => succ (succ x)", Lam("x", Nat, app(c("add2"), v("x"))), Lam("x", Nat, succ(succ(v("x")))));
// eta: a function equals its own one-step wrapper.
eq("succ  ==  fun x => succ x", c("succ"), Lam("x", Nat, succ(v("x"))));
eq("add2  ==  fun x => succ (succ x)", c("add2"), Lam("x", Nat, succ(succ(v("x")))));
