// Addition, by recursion on the second argument (chapter 9).

import { type Expr, v, c, app, Lam, arrow } from "./terms.ts";
import { addDef } from "./kernel3.ts";
import { Nat, succ, natRec } from "./nat.ts";

export const add = (m: Expr, n: Expr): Expr => app(c("add"), m, n);

// add m zero     = m
// add m (succ k) = succ (add m k)
addDef(
  "add",
  arrow(Nat, arrow(Nat, Nat)),
  Lam("m", Nat, Lam("n", Nat,
    natRec(1,
      Lam("_", Nat, Nat), // the motive: we are building a Nat
      v("m"), // zero case
      Lam("k", Nat, Lam("sum", Nat, succ(v("sum")))), // succ case: `sum` is add m k
      v("n")))),
);
