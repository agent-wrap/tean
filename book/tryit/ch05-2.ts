import { c, Prop, Type, attempt } from "./terms.ts";
import { infer, addAxiom } from "./kernel1.ts";

addAxiom("Nat", Type);
addAxiom("zero", c("Nat"));
addAxiom("Rain", Prop); // a statement
addAxiom("saw_it", c("Rain")); // a proof of it
addAxiom("Snow", Prop); // another statement, with no proof here

for (const name of ["zero", "Nat", "saw_it", "Rain", "Snow"]) attempt(name, () => infer(c(name)));
