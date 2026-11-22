import { type Expr, v, c, app, Prop, Lam, arrow, attempt } from "./terms.ts";
import { addAxiom, addTheorem } from "./kernel2.ts";
import { Nat, zero } from "./nat-axioms.ts";

addAxiom("Even", arrow(Nat, Prop));
const Even = (n: Expr): Expr => app(c("Even"), n);

// Statement: if `add2 zero` is even, then `two` is even.
const statement = arrow(Even(app(c("add2"), zero)), Even(c("two")));

// The two sides compute to the same number, so the kernel sees one
// proposition. What is the shortest function from a thing to itself?
const proof: Expr = Lam("h", Even(app(c("add2"), zero)), v("TODO"));

const ok = attempt("theorem even_same", () => addTheorem("even_same", statement, proof));
console.log(ok ? "✓ proved, and computation did the work" : "✗ not a proof yet");
