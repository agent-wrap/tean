import { type Expr, v, c, app, show, Lam } from "./terms.ts";
import { whnf } from "./kernel2.ts";
import { Nat, zero, succ } from "./nat-axioms.ts";

const trace = (label: string, e: Expr): void => console.log(`${label.padEnd(24)} ~>  ${show(whnf(e))}`);

trace("two", c("two"));
trace("add2 zero", app(c("add2"), zero));
trace("succ (add2 zero)", succ(app(c("add2"), zero)));
trace("fun x => add2 x", Lam("x", Nat, app(c("add2"), v("x"))));
