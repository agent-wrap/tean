import { type Expr, v, app, Lam, attempt } from "./terms.ts";
import { rules, addTheorem } from "./kernel3.ts";
import { zero, num } from "./nat.ts";
import { Eq, refl } from "./eq.ts";

// You are the attacker. The kernel below has lost its argument check.
// Get it to accept a proof that 0 = 1.
// A stated type is still compared with the proof's type, so `refl 0`
// alone will not do. Hide the lie inside a function call instead.
const lie = Eq(zero, num(1));
const forged: Expr = app(Lam("h", Eq(zero, zero), v("h")), refl(zero)); // TODO: this one is honest

rules.checkArg = false;
const fooled = attempt("weak kernel", () => addTheorem("zero_is_one", lie, forged));
rules.checkArg = true;
const caught = !attempt("real kernel", () => addTheorem("zero_is_one_again", lie, forged));

console.log(fooled && caught ? "✓ forged, and the real kernel refuses it" : "✗ the weak kernel was not fooled");
