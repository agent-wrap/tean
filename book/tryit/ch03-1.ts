import { base, arrow, bvar, lam, app, check } from "./ch03.ts";

const A = base("A");
const B = base("B");

// fun f : A -> B => fun x : A => f x
check("apply", lam(arrow(A, B), lam(A, app(bvar(1), bvar(0)))));

// (fun x : A => x) y, where y : B is in scope as #0
check("identity on the wrong type", app(lam(A, bvar(0)), bvar(0)), [B]);
