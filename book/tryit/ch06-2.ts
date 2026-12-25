import { type Expr, app, c, instantiate, show, spine } from "./terms.ts";
import { env } from "./kernel2.ts";
import { zero } from "./nat-axioms.ts";

// whnf's two rules, fired one at a time.
function step(e: Expr): [rule: string, next: Expr] | null {
  const [head, args] = spine(e);
  if (head.kind === "lam" && args[0] !== undefined) return ["beta", app(instantiate(head.body, args[0]), ...args.slice(1))];
  const d = head.kind === "const" ? env.get(head.name) : undefined;
  return d?.kind === "def" ? ["delta", app(d.value, ...args)] : null;
}

const start = app(c("add2"), zero);
console.log(`start  ${show(start)}`);
for (let s = step(start); s !== null; s = step(s[1])) console.log(`${s[0].padEnd(5)}  ${show(s[1])}`);
console.log("stop   the head has no value");
