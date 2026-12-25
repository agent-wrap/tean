import { c, arrow, attempt } from "./terms.ts";
import { addInductive } from "./kernel3.ts";
import { Nat } from "./nat.ts";

addInductive({ name: "Bool", params: [], indices: [], level: 1, ctors: [{ name: "true", fields: [] }, { name: "false", fields: [] }] });

// A tree with one child per number. Tree is what the field RETURNS.
attempt("Tree", () =>
  addInductive({ name: "Tree", params: [], indices: [], level: 1, ctors: [{ name: "node", fields: [["child", arrow(Nat, c("Tree"))]] }] }),
);

// Bad is what the field TAKES.
attempt("Bad", () =>
  addInductive({ name: "Bad", params: [], indices: [], level: 1, ctors: [{ name: "mk", fields: [["test", arrow(c("Bad"), c("Bool"))]] }] }),
);
