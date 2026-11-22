import { c, Prop } from "./terms.ts";
import { defEq, addAxiom } from "./kernel2.ts";
import { Nat } from "./nat-axioms.ts";

addAxiom("P", Prop); // a statement
addAxiom("h1", c("P")); // a proof of it
addAxiom("h2", c("P")); // another proof of it
addAxiom("a", Nat); // a number
addAxiom("b", Nat); // another number

console.log(`h1 == h2   (two proofs of P)   ${defEq(c("h1"), c("h2"))}`);
console.log(`a  == b    (two numbers)       ${defEq(c("a"), c("b"))}`);
