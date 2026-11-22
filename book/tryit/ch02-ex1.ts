import { type Expr, bvar, lam, app, show } from "./ch02.ts";

// Translate by counting binders outward from each variable.
// Each 9 is a placeholder for the right index.
const first: Expr = lam(lam(bvar(9))); // TODO: fun x => fun y => x
const s: Expr = lam(lam(lam(app(bvar(9), bvar(9), bvar(9))))); // TODO: fun x => fun y => fun z => x z (y z)

const check = (got: Expr, want: string): void => console.log(`${show(got) === want ? "✓" : "✗"} ${show(got)}`);
check(first, "(fun => (fun => #1))");
check(s, "(fun => (fun => (fun => ((#2 #0) (#1 #0)))))");
