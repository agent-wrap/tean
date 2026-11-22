import { v, app, Lam, attempt } from "./terms.ts";
import { rules, addTheorem } from "./kernel3.ts";
import { num } from "./nat.ts";
import { Eq, refl } from "./eq.ts";

// A function that wants a proof of 2 = 3, handed a proof of 2 = 2.
const forged = app(Lam("h", Eq(num(2), num(3)), v("h")), refl(num(2)));

attempt("2 = 3, argument check on", () => addTheorem("two_is_three", Eq(num(2), num(3)), forged));

rules.checkArg = false;
attempt("2 = 3, argument check off", () => addTheorem("two_is_three", Eq(num(2), num(3)), forged));
