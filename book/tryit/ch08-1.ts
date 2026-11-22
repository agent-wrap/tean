import { c, app, attempt } from "./terms.ts";
import { infer } from "./kernel3.ts";
import { zero, succ } from "./nat.ts";

// nat.ts declared Nat. These three names are now in the environment.
attempt("Nat", () => infer(c("Nat")));
attempt("zero", () => infer(zero));
attempt("succ", () => infer(c("succ")));
attempt("succ (succ zero)", () => infer(succ(succ(zero))));
attempt("succ succ", () => infer(app(c("succ"), c("succ"))));
