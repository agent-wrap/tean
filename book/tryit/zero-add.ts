// Chapter 10's first proof by induction, for the blocks after it.

import { type Expr, v, c, Lam, Pi } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { Nat, zero, natRec } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl, congr } from "./eq.ts";

const [n, k] = [v("n"), v("k")];
const goal = (x: Expr): Expr => Eq(add(zero, x), x);

// 0 + n = n
addTheorem(
  "zero_add",
  Pi("n", Nat, goal(n)),
  Lam("n", Nat,
    natRec(0, Lam("k", Nat, goal(k)), refl(zero), Lam("k", Nat, Lam("ih", goal(k), congr(c("succ"), add(zero, k), k, v("ih")))), n)),
);
