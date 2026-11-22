import { type Expr, v, c, Lam, Pi, attempt } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { Nat, succ, natRec } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl, congr } from "./eq.ts";

const [m, n, k] = [v("m"), v("n"), v("k")];

// For every m and n:  succ m + n  =  succ (m + n).
// By induction on n, with m fixed.
const goal = (x: Expr): Expr => Eq(add(succ(m), x), succ(add(m, x)));

const ok = attempt("succ m + n = succ (m + n)", () =>
  addTheorem(
    "succ_add",
    Pi("m", Nat, Pi("n", Nat, goal(n))),
    Lam("m", Nat, Lam("n", Nat,
      natRec(0,
        Lam("k", Nat, goal(k)),
        // base: succ m + 0 = succ (m + 0). Both sides compute to succ m.
        refl(m), // TODO
        // step: ih : succ m + k = succ (m + k).
        // Wanted:  succ (succ m + k) = succ (succ (m + k)).
        Lam("k", Nat, Lam("ih", goal(k), v("ih"))), // TODO: congr(c("succ"), left, right, ih)
        n))),
  ),
);
console.log(ok ? "✓ proved by induction" : "✗ not a proof yet");
void [c, congr];
