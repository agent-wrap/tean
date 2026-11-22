import { type Expr, v, lam, app, normalize } from "./ch01.ts";

const f = v("f");
const x = v("x");
const two = lam("f", lam("x", app(f, app(f, x))));
const plus = lam("m", lam("n", lam("f", lam("x", app(v("m"), f, app(v("n"), f, x))))));

// times m n: apply "f, n times" m times over. Start from plus and
// change what m is given to repeat.
const times: Expr = lam("m", lam("n", lam("f", lam("x", app(v("m"), app(v("n"), f), x)))));

const six = "(fun f => (fun x => (f (f (f (f (f (f x))))))))";
const got = normalize(app(times, two, app(plus, two, lam("f", lam("x", app(f, x))))));
console.log(`${got === six ? "✓" : "✗"} times 2 (plus 2 1) = ${got}`);
