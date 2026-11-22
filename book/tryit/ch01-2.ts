import { type Expr, v, lam, app, show, freeVars } from "./ch01.ts";

const free = (label: string, e: Expr): void =>
  console.log(`${label.padEnd(26)} free: ${[...freeVars(e)].join(", ") || "none"}`);

free("fun x => x", lam("x", v("x")));
free("fun x => y", lam("x", v("y")));
free("fun x => fun y => x y z", lam("x", lam("y", app(v("x"), v("y"), v("z")))));
free("(fun x => x) x", app(lam("x", v("x")), v("x")));
console.log(show(app(lam("x", v("x")), v("x"))));
