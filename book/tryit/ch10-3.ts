import { type Expr, v, c, Lam, Pi, attempt } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { Nat, zero, natRec } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl, congr } from "./eq.ts";

const n = v("n");
const k = v("k");

// What we prove for each k: 0 + k = k.
const goal = (x: Expr): Expr => Eq(add(zero, x), x);

attempt("0 + n = n", () =>
  addTheorem(
    "zero_add",
    Pi("n", Nat, goal(n)),
    Lam("n", Nat,
      natRec(0,
        Lam("k", Nat, goal(k)), // the motive: a statement about k
        refl(zero), // base: 0 + 0 = 0 computes
        // step: from ih : 0 + k = k, get succ (0 + k) = succ k,
        // and 0 + succ k computes to succ (0 + k).
        Lam("k", Nat, Lam("ih", goal(k), congr(c("succ"), add(zero, k), k, v("ih")))),
        n)),
  ),
);
