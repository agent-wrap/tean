import { v, c, Type, attempt } from "./terms.ts";
import { infer, addInductive } from "./kernel3.ts";

// False: a proposition with no constructors. Nothing builds a proof.
attempt("False", () => addInductive({ name: "False", params: [], indices: [], level: 0, ctors: [] }));
attempt("False is a", () => infer(c("False")));

// A box in Type that claims to hold any type at all.
attempt("Box", () =>
  addInductive({ name: "Box", params: [], indices: [], level: 1, ctors: [{ name: "box", fields: [["T", Type], ["x", v("T")]] }] }),
);
