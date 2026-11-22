import { bvar, lam, app, show } from "./ch02.ts";

// fun x => fun y => x y
console.log(show(lam(lam(app(bvar(1), bvar(0))))));

// Chapter 1's collision. zero is fun f => fun x => x,
// and false is fun x => fun y => y.
const zero = lam(lam(bvar(0)));
const no = lam(lam(bvar(0)));
console.log(show(zero), show(no), JSON.stringify(zero) === JSON.stringify(no));
