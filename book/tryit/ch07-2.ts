import { type Expr, c, app, show, spine } from "./terms.ts";
import { addAxiom, whnf, defEq } from "./kernel2.ts";
import { Nat, zero, succ } from "./nat-axioms.ts";

// Follow defEq through a call: reduce both sides, look at the heads,
// then compare the arguments the same way.
function follow(a: Expr, b: Expr, indent = ""): void {
  const [x, y] = [whnf(a), whnf(b)];
  const [[f, as], [g, bs]] = [spine(x), spine(y)];
  const same = show(f) === show(g);
  console.log(`${indent}${show(a)}  ==  ${show(b)}`);
  console.log(`${indent}  whnf: ${show(x)}  and  ${show(y)}: ${same ? "same head" : "different heads, so no"}`);
  if (same) as.forEach((arg, i) => follow(arg, bs[i] ?? arg, `${indent}    `));
}

follow(app(c("add2"), zero), c("two"));
console.log();
follow(app(c("add2"), zero), succ(zero));

// Two numbers nobody has said anything about.
addAxiom("m", Nat);
addAxiom("n", Nat);
console.log(`\nm  ==  n   ${defEq(c("m"), c("n"))}`);
