import { type Expr, v, c, app, Lam, Pi, arrow, show, attempt } from "./terms.ts";
import { addDef, addTheorem, defEq } from "./kernel3.ts";
import { Nat, zero, succ, num, natRec } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl, congr, symm, trans } from "./eq.ts";
import { succAdd } from "./succ-add.ts";

const [n, k] = [v("n"), v("k")];
const double = (x: Expr): Expr => app(c("double"), x);

// THE PROGRAM. double zero = zero, double (succ k) = succ (succ (double k)).
addDef("double", arrow(Nat, Nat),
  Lam("n", Nat, natRec(1, Lam("_", Nat, Nat), zero, Lam("k", Nat, Lam("d", Nat, succ(succ(v("d"))))), n)));
console.log(`double 3 == 6 : ${defEq(double(num(3)), num(6))}`);

// THE SPEC. For every n, double n = n + n.
const spec = Pi("n", Nat, Eq(double(n), add(n, n)));
console.log(`spec          : ${show(spec)}`);

// THE PROOF. Induction on n. In the step, for a given k:
//   ih    : double k = k + k
//   want  : succ (succ (double k)) = succ (succ k + k)       (both sides, computed)
const goal = (x: Expr): Expr => Eq(double(x), add(x, x));
const step = Lam("k", Nat, Lam("ih", goal(k),
  congr(c("succ"), succ(double(k)), add(succ(k), k),
    trans(succ(double(k)), succ(add(k, k)), add(succ(k), k),
      congr(c("succ"), double(k), add(k, k), v("ih")), //     succ (double k) = succ (k + k)
      symm(add(succ(k), k), succ(add(k, k)), succAdd(k, k))))), // succ (k + k) = succ k + k
);
attempt("theorem double_spec", () =>
  addTheorem("double_spec", spec, Lam("n", Nat, natRec(0, Lam("k", Nat, goal(k)), refl(zero), step, n))));
