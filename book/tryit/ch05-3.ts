import { v, c, app, Prop, Type, Pi, arrow, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

// A program and a property, as bare names for now.
addAxiom("List", Type);
addAxiom("sort", arrow(c("List"), c("List")));
addAxiom("Sorted", arrow(c("List"), Prop));

// The spec: for every list xs, sort xs is sorted.
const spec = Pi("xs", c("List"), app(c("Sorted"), app(c("sort"), v("xs"))));
attempt("spec", () => spec);
attempt("spec is a", () => infer(spec));

// Nobody has proved it. But anyone can ASSUME it:
attempt("axiom sort_correct", () => addAxiom("sort_correct", spec));
attempt("sort_correct", () => infer(c("sort_correct")));
