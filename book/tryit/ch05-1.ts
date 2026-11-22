import { v, c, app, Prop, Lam, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

// Two statements. We do not say what they claim, only that they are statements.
addAxiom("A", Prop);
addAxiom("B", Prop);
const A = c("A");
const B = c("B");

// Chapter 1's `1`, chapter 3's `apply`: fun f => fun x => f x
const proof = Lam("f", arrow(A, B), Lam("x", A, app(v("f"), v("x"))));
attempt("proof", () => infer(proof));
attempt("what it proves", () => infer(infer(proof)));
