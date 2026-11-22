import { checkExport } from "./export-reader.ts";
import { lines } from "./proof-file.ts";

// Add a theorem to the file by hand:  same : A -> A,  proved by
// fun x : A => x.  In the file, expression 1 is A, expression 5 is #0
// and expression 6 is #1. Name 5 is "x".
const extra = [
  '{"in":6,"str":{"pre":0,"str":"same"}}',
  '{"ie":10,"forallE":{"name":5,"type":1,"body":1,"binderInfo":"default"}}', // A -> A
  '{"ie":11,"lam":{"name":5,"type":1,"body":6,"binderInfo":"default"}}', // TODO: the body should be x
  '{"thm":{"name":6,"levelParams":[],"type":10,"value":11,"all":[6]}}',
];

const accepted = checkExport([...lines, ...extra]);
console.log(accepted.includes("same") ? "✓ your theorem is in the environment" : "✗ `same` was refused");
