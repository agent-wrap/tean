// The same lines, through a different checker: the full TypeScript port
// of Lean's kernel in this book's repository (src/).
import { ExportParser } from "../../src/export/parser.ts";
import { Checker, tryStep } from "../../src/checker.ts";
import { lines } from "./proof-file.ts";

const parser = new ExportParser();
const checker = new Checker();

for (const line of lines) {
  const step = tryStep(() => {
    const decl = parser.processLine(line);
    if (decl === null) return null; // a table line, not a declaration
    checker.addDecl(decl);
    return decl.kind === "inductive" ? "inductive" : `${decl.kind} ${decl.name.toString()}`;
  });
  if (!step.ok) console.log(`refused (${step.error.kind === "refusal" ? step.error.code : "bug"})`);
  else if (step.value !== null) console.log(`${step.value.padEnd(28)} : accepted`);
}
