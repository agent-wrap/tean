import { type Expr, v, c, app, Lam, Pi, arrow, attempt } from "./terms.ts";
import { addDef, addTheorem, defEq } from "./kernel3.ts";
import { Nat, zero, succ, num } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl } from "./eq.ts";

// A new "addition", written in a hurry: it returns its first argument.
const plus = (a: Expr, b: Expr): Expr => app(c("plus"), a, b);
addDef("plus", arrow(Nat, arrow(Nat, Nat)), Lam("m", Nat, Lam("n", Nat, v("m"))));

// The spec someone wrote for it: adding zero changes nothing.
const [m, n] = [v("m"), v("n")];
attempt("plus: m + 0 = m", () => addTheorem("plus_zero", Pi("m", Nat, Eq(plus(m, zero), m)), Lam("m", Nat, refl(m))));
console.log(`plus 2 3 == 5 : ${defEq(plus(num(2), num(3)), num(5))}`);

// A second spec: one more on the right is one more in the answer.
// Asked of plus, and of chapter 9's add.
const oneMore = (f: typeof plus): Expr => Pi("m", Nat, Pi("n", Nat, Eq(f(m, succ(n)), succ(f(m, n)))));
const proof = (f: typeof plus): Expr => Lam("m", Nat, Lam("n", Nat, refl(succ(f(m, n)))));
attempt("plus: m + succ n", () => addTheorem("plus_succ", oneMore(plus), proof(plus)));
attempt("add:  m + succ n", () => addTheorem("add_succ", oneMore(add), proof(add)));
