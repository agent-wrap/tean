import { type Expr, v, c, attempt } from "./terms.ts";
import { defEq, infer } from "./kernel3.ts";
import { zero, num } from "./nat.ts";
import { add } from "./add.ts";
import { Eq } from "./eq.ts";
import "./zero-add.ts"; // step 3's theorem

// The kernel's question. It answers by computing.
const ask = (label: string, a: Expr, b: Expr): void => console.log(`${label.padEnd(28)} : ${defEq(a, b)}`);
ask("2 + 3  ==  5", add(num(2), num(3)), num(5));
ask("0 + n  ==  n", add(zero, v("n")), v("n"));
ask("5  ==  6", num(5), num(6));

// The statement. It is a term with a type, whether or not it is true.
attempt("Eq 5 6", () => infer(Eq(num(5), num(6))));
// And a proof of one that the kernel's own question missed.
attempt("zero_add", () => infer(c("zero_add")));
