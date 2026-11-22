import { c, Prop, Type, sort, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

addAxiom("Nat", Type);
attempt("Nat", () => infer(c("Nat")));
attempt("Nat -> Nat", () => infer(arrow(c("Nat"), c("Nat"))));
attempt("Type", () => infer(Type));
attempt("Type -> Type", () => infer(arrow(Type, Type)));
attempt("Sort 2", () => infer(sort(2)));
attempt("Prop", () => infer(Prop));
