import { c, show } from "./terms.ts";
import { infer, addInductive } from "./kernel3.ts";
import "./nat.ts";

addInductive({ name: "Bool", params: [], indices: [], level: 1, ctors: [{ name: "true", fields: [] }, { name: "false", fields: [] }] });

console.log(`Bool.rec : ${show(infer(c("Bool.rec", 1)))}`);
console.log(`Nat.rec  : ${show(infer(c("Nat.rec", 1)))}`);
