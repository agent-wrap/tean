import { type Expr, v, c, app, Lam, Pi, arrow, attempt } from "./terms.ts";
import { addDef, addTheorem, defEq } from "./kernel3.ts";
import { Nat, zero, num } from "./nat.ts";
import { Eq, refl } from "./eq.ts";

// A new "addition", written in a hurry: it returns its first argument.
const plus = (a: Expr, b: Expr): Expr => app(c("plus"), a, b);
addDef("plus", arrow(Nat, arrow(Nat, Nat)), Lam("m", Nat, Lam("n", Nat, v("m"))));

// The spec someone wrote for it: adding zero changes nothing.
const n = v("n");
attempt("theorem plus_zero", () => addTheorem("plus_zero", Pi("n", Nat, Eq(plus(n, zero), n)), Lam("n", Nat, refl(n))));

console.log(`plus 2 3 == 5 : ${defEq(plus(num(2), num(3)), num(5))}`);
