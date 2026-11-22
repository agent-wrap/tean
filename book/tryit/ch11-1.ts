import { v, c, app, Lam, arrow, attempt } from "./terms.ts";
import { rules, addDef, addTheorem, addInductive, type Inductive } from "./kernel3.ts";

addInductive({ name: "False", params: [], indices: [], level: 0, ctors: [] });
const False = c("False");
const Bad = c("Bad");

// Chapter 8's forbidden shape: the field takes a Bad as input.
const bad: Inductive = { name: "Bad", params: [], indices: [], level: 1, ctors: [{ name: "mk", fields: [["f", arrow(Bad, False)]] }] };

attempt("Bad, positivity on", () => addInductive(bad));

rules.positivity = false; // the forgery: one check, switched off
attempt("Bad, positivity off", () => addInductive(bad));

// Every Bad holds a function that refutes Bads. Feed it itself.
attempt("notBad : Bad -> False", () =>
  addDef("notBad", arrow(Bad, False),
    Lam("b", Bad, app(c("Bad.rec", 0), Lam("_", Bad, False), Lam("f", arrow(Bad, False), app(v("f"), v("b"))), v("b")))));

// notBad is itself a function from Bad to False, so it builds a Bad.
attempt("theorem boom : False", () => addTheorem("boom", False, app(c("notBad"), app(c("mk"), c("notBad")))));
