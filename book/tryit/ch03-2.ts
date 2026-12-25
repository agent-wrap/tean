import { base, arrow, bvar, lam, app, check } from "./ch03.ts";

const A = base("A");
const B = base("B");

check("fun x : A => x", lam(A, bvar(0)));
check("fun x : A => fun y : B => x", lam(A, lam(B, bvar(1))));
check("fun x : A => x x", lam(A, app(bvar(0), bvar(0))));

// Give x a function type instead. Does that help?
check("fun x : A -> B => x x", lam(arrow(A, B), app(bvar(0), bvar(0))));
