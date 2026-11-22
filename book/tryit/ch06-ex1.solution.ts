import { type Expr, c, app, show } from "./terms.ts";
import { whnf } from "./kernel2.ts";
import { zero, succ } from "./nat-axioms.ts";

// whnf stops at the head. Full normalization keeps going: after the
// head is settled, normalize every part of what is left.
function normalize(e: Expr): Expr {
  const w = whnf(e);
  switch (w.kind) {
    case "app":
      return app(normalize(w.fn), normalize(w.arg));
    case "lam":
    case "pi":
      return { kind: w.kind, type: normalize(w.type), body: normalize(w.body) };
    default:
      return w;
  }
}

const got = show(normalize(succ(app(c("add2"), zero))));
console.log(`${got === "succ (succ (succ zero))" ? "✓" : "✗"} ${got}`);
