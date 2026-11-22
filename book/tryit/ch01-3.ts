import { v, lam, show, subst } from "./ch01.ts";

// The constant function: ignore the argument, return whatever x is.
const constX = lam("y", v("x"));

// Put z where x was. Nothing can go wrong: z is a new name.
console.log(show(subst(constX, "x", v("z"))));

// Put y where x was. The body will mention y, and the binder is y.
console.log(show(subst(constX, "x", v("y"))));
