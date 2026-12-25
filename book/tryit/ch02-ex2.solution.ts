import { type Expr, bvar, fvar, lam, app, show, lift, instantiate } from "./ch02.ts";

// By hand first: work each one out on paper, then write your answer.
// At every index ask one question: how does it compare with the depth?
const c = fvar("c");
const answers: [question: string, yours: Expr, truth: Expr][] = [
  ["lift  fun => fun => #1 #3  by 1", lam(lam(app(bvar(1), bvar(4)))), lift(lam(lam(app(bvar(1), bvar(3)))), 0, 1)],
  ["instantiate  fun => #2  with c", lam(bvar(1)), instantiate(lam(bvar(2)), c)],
  ["instantiate  fun => #1 #0  with #3", lam(app(bvar(4), bvar(0))), instantiate(lam(app(bvar(1), bvar(0))), bvar(3))],
  ["instantiate  #0 (fun => #1)  with #2", app(bvar(2), lam(bvar(3))), instantiate(app(bvar(0), lam(bvar(1))), bvar(2))],
];
for (const [question, yours, truth] of answers) console.log(`${show(yours) === show(truth) ? "✓" : "✗"} ${question.padEnd(38)} ${show(yours)}`);
