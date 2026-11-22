import { v, Type, Lam, Pi, arrow, show, showIndices } from "./terms.ts";

// The identity function, for every type at once.
const id = Lam("A", Type, Lam("x", v("A"), v("x")));
console.log(show(id));
console.log(showIndices(id));

// Its type: for every type A, a function from A to A.
console.log(show(Pi("A", Type, arrow(v("A"), v("A")))));
