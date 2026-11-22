import { v, Lam, Pi, attempt } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { Nat, zero } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl } from "./eq.ts";

const n = v("n");

// For every n: n + 0 = n. Proof attempt: "it computes".
attempt("n + 0 = n", () => addTheorem("add_zero", Pi("n", Nat, Eq(add(n, zero), n)), Lam("n", Nat, refl(n))));

// For every n: 0 + n = n. Same proof attempt.
attempt("0 + n = n", () => addTheorem("zero_add", Pi("n", Nat, Eq(add(zero, n), n)), Lam("n", Nat, refl(n))));
