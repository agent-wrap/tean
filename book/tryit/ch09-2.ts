import { type Expr, v, show, spine, Lam } from "./terms.ts";
import { whnf } from "./kernel3.ts";
import { Nat, num, succ } from "./nat.ts";
import { add } from "./add.ts";

// The two long arguments of add's recursor, printed as C and S.
const C = show(Lam("_", Nat, Nat), [], true); // the motive
const S = show(Lam("k", Nat, Lam("sum", Nat, succ(v("sum")))), [], true); // the succ case
const short = (e: Expr): string => show(e).replaceAll(C, "C").replaceAll(S, "S");

// Settle the head, then go inside the succ and do it again.
let e = add(num(2), num(2));
for (let more = true; more; ) {
  const next = whnf(e);
  console.log(`${short(e).padEnd(16)} ~>  ${short(next)}`);
  const inner = spine(next)[1][0];
  more = inner !== undefined && /rec/.test(show(inner));
  if (more && inner !== undefined) e = inner;
}
