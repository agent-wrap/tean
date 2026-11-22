import { type Expr, v, lam, app, show, step, normalize } from "./ch01.ts";

const id = lam("x", v("x"));
const k = lam("x", lam("y", v("x"))); // the constant function
const w = lam("x", app(v("x"), v("x"))); // apply the argument to itself

// One step at a time: k a b
let e: Expr | null = app(k, v("a"), v("b"));
while (e !== null) {
  console.log(show(e));
  e = step(e);
}

console.log(normalize(app(id, v("a"))));
console.log(normalize(app(w, w)));
