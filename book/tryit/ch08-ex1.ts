import { v, c, Prop, show, attempt } from "./terms.ts";
import { infer, addInductive } from "./kernel3.ts";

// Chapter 5 assumed And with three axioms. Declare it instead.
// And P Q is a proposition (level 0) with two parameters, and ONE
// constructor, `both`, whose two fields are a proof of P and a proof of Q.
attempt("And", () =>
  addInductive({
    name: "And",
    params: [["P", Prop], ["Q", Prop]],
    indices: [],
    level: 0,
    ctors: [{ name: "both", fields: [["p", v("P")]] }], // TODO: the second field
  }),
);

let got = "";
attempt("both", () => {
  got = show(infer(c("both")));
  return infer(c("both"));
});
console.log(got === "(P : Prop) -> (Q : Prop) -> P -> Q -> And P Q" ? "✓ that is And" : "✗ `both` does not have the wanted type yet");
