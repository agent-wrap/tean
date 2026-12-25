import { type Expr, bvar, Type, showIndices } from "./terms.ts";
import { infer } from "./kernel1.ts";

// Inside:  fun A : Type => fun x : A => fun y : A => ...
// Nearest binder first, each type as it was written at its own binder.
const ctx: Expr[] = [bvar(1), bvar(0), Type]; // y : #1,  x : #0,  A : Type

// VAR lifts what it finds at position i by i + 1. What does it answer?
const answers: [question: string, yours: Expr, truth: Expr][] = [
  ["the type of #0, which is y", bvar(1), infer(bvar(0), ctx)], // TODO: your answer goes in the middle
  ["the type of #1, which is x", bvar(0), infer(bvar(1), ctx)], // TODO: and here
];
for (const [question, yours, truth] of answers) console.log(`${showIndices(yours) === showIndices(truth) ? "✓" : "✗"} ${question} : ${showIndices(yours)}`);
