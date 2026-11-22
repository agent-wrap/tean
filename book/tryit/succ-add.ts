// The lemma from chapter 10's exercise, for the proofs that use it.

import { type Expr, v, c, app, Lam, Pi } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { Nat, succ, natRec } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl, congr } from "./eq.ts";

const [m, n, k] = [v("m"), v("n"), v("k")];
const goal = (x: Expr): Expr => Eq(add(succ(m), x), succ(add(m, x)));

// succ m + n = succ (m + n)
addTheorem(
  "succ_add",
  Pi("m", Nat, Pi("n", Nat, goal(n))),
  Lam("m", Nat, Lam("n", Nat,
    natRec(0,
      Lam("k", Nat, goal(k)),
      refl(succ(m)),
      Lam("k", Nat, Lam("ih", goal(k), congr(c("succ"), add(succ(m), k), succ(add(m, k)), v("ih")))),
      n))),
);

export const succAdd = (a: Expr, b: Expr): Expr => app(c("succ_add"), a, b);
