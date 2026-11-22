import { v, c, app, Prop, Lam, arrow, attempt } from "./terms.ts";
import { rules, addAxiom, addTheorem } from "./kernel3.ts";

addAxiom("P", Prop);
addAxiom("h1", c("P")); // two proofs of P
addAxiom("h2", c("P"));
addAxiom("Q", arrow(c("P"), Prop)); // a statement ABOUT a proof of P

// "If Q holds of h1, it holds of h2." True: h1 and h2 are the same proof.
const statement = arrow(app(c("Q"), c("h1")), app(c("Q"), c("h2")));
const proof = Lam("q", app(c("Q"), c("h1")), v("q"));

attempt("proof irrelevance on", () => addTheorem("same", statement, proof));

rules.proofIrrelevance = false;
attempt("proof irrelevance off", () => addTheorem("same2", statement, proof));
