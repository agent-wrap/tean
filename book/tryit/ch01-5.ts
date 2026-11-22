import { v, lam, app, normalize } from "./ch01.ts";

// n is "apply f to x, n times".
const f = v("f");
const x = v("x");
const one = lam("f", lam("x", app(f, x)));
const two = lam("f", lam("x", app(f, app(f, x))));
const three = lam("f", lam("x", app(f, app(f, app(f, x)))));
// plus m n: apply f n times, then m more times.
const plus = lam("m", lam("n", lam("f", lam("x", app(v("m"), f, app(v("n"), f, x))))));

console.log(normalize(app(plus, one, two)));

// false picks the second of two arguments.
const no = lam("x", lam("y", v("y")));
console.log(normalize(app(plus, three, no)));
