import { type Expr, v, c, app, Lam, arrow, attempt } from "./terms.ts";
import { addDef, defEq } from "./kernel3.ts";
import { Nat, zero, num, natRec } from "./nat.ts";
import { add } from "./add.ts";

const mul = (m: Expr, n: Expr): Expr => app(c("mul"), m, n);

// mul m zero     = zero
// mul m (succ k) = add (mul m k) m
attempt("def mul", () =>
  addDef(
    "mul",
    arrow(Nat, arrow(Nat, Nat)),
    Lam("m", Nat, Lam("n", Nat,
      natRec(1,
        Lam("_", Nat, Nat),
        zero, // zero case
        Lam("k", Nat, Lam("product", Nat, add(v("product"), zero))), // TODO: `product` is mul m k
        v("n")))),
  ),
);

const ok = defEq(mul(num(2), num(3)), num(6));
console.log(ok ? "✓ 2 * 3 == 6" : "✗ 2 * 3 is not 6 yet");
