import { v, c, app, Type, attempt } from "./terms.ts";
import { infer, addInductive } from "./kernel3.ts";
import { Nat, zero, succ } from "./nat.ts";

// List A: the element type A is a PARAMETER. Every constructor
// returns a list of the same A.
addInductive({
  name: "List",
  params: [["A", Type]],
  indices: [],
  level: 1,
  ctors: [
    { name: "nil", fields: [] },
    { name: "cons", fields: [["head", v("A")], ["tail", app(c("List"), v("A"))]] },
  ],
});
attempt("nil", () => infer(c("nil")));
attempt("cons", () => infer(c("cons")));

// Vec A n: the length n is an INDEX. Each constructor picks its own.
addInductive({
  name: "Vec",
  params: [["A", Type]],
  indices: [["len", Nat]],
  level: 1,
  ctors: [
    { name: "vnil", fields: [], indices: [zero] },
    { name: "vcons", fields: [["n", Nat], ["head", v("A")], ["tail", app(c("Vec"), v("A"), v("n"))]], indices: [succ(v("n"))] },
  ],
});
attempt("vnil", () => infer(c("vnil")));
attempt("vcons", () => infer(c("vcons")));
