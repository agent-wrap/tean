import { type Expr, base, arrow, bvar, lam, app, check } from "./ch03.ts";

const A = base("A");
const B = base("B");
const C = base("C");

// The type is the spec. Write a term that has it.
// Wanted: (A -> B) -> (B -> C) -> A -> C
// fun f : A -> B => fun g : B -> C => fun x : A => ...
const compose: Expr = lam(arrow(A, B), lam(arrow(B, C), lam(A, app(bvar(2), bvar(0))))); // TODO: the body is not g (f x) yet

const got = check("compose", compose);
console.log(got === "(A -> B) -> (B -> C) -> A -> C" ? "✓ that is the type" : "✗ not the wanted type yet");
