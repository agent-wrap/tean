import { type Expr, v, Type, Lam, show } from "./terms.ts";
import { infer } from "./kernel1.ts";

// In TypeScript:  const first = <A, B>(x: A, y: B): A => x
// Here the type arguments are ordinary arguments. Finish the term.
const first: Expr = Lam("A", Type, Lam("B", Type, Lam("x", v("A"), Lam("y", v("B"), v("x")))));

const got = show(infer(first));
console.log(got);
console.log(got === "(A : Type) -> (B : Type) -> A -> B -> A" ? "✓ that is the type" : "✗ not the wanted type yet");
