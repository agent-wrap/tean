import { bvar, fvar, lam, app, show, instantiate } from "./ch02.ts";

// The body of  fun x => fun y => x y  is  fun => #1 #0.
const body = lam(app(bvar(1), bvar(0)));

// Call it with the free variable c.
console.log(show(instantiate(body, fvar("c"))));

// Chapter 1's trap. The argument is `fun => #0 #1`, whose #1 points
// outside it. It is about to move under the binder in `body`.
const arg = lam(app(bvar(0), bvar(1)));
console.log(show(instantiate(body, arg)));
