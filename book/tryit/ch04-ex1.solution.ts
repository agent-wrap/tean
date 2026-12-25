import { type Expr, bvar, Type, showIndices } from "./terms.ts";
import { infer } from "./kernel1.ts";

// Inside:  fun A : Type => fun x : A => fun y : A => ...
// Nearest binder first, each type as it was written at its own binder.
const ctx: Expr[] = [bvar(1), bvar(0), Type]; // y : #1,  x : #0,  A : Type

// Both have type A, and from inside all three binders A is #2. The stored
// types differ only because they were written at different depths.
// VAR lifts what it finds at position i by i + 1. What does it answer?
const answers: [question: string, yours: Expr, truth: Expr][] = [
  ["the type of #0, which is y", bvar(2), infer(bvar(0), ctx)],
  ["the type of #1, which is x", bvar(2), infer(bvar(1), ctx)],
];
for (const [question, yours, truth] of answers) console.log(`${showIndices(yours) === showIndices(truth) ? "✓" : "✗"} ${question} : ${showIndices(yours)}`);
