import { bvar, fvar, lam, app, show, lift } from "./ch02.ts";

// `g #0`: the #0 points one binder OUT of this term.
const open = app(fvar("g"), bvar(0));
console.log(`${show(open)}  lifted:  ${show(lift(open, 0, 1))}`);

// `fun => #0 #1`: #0 is the term's own binder, #1 points out.
const mixed = lam(app(bvar(0), bvar(1)));
console.log(`${show(mixed)}  lifted:  ${show(lift(mixed, 0, 1))}`);
