import { checkExport } from "./export-reader.ts";
import { ExportParser } from "../../src/export/parser.ts";
import { Checker, tryStep } from "../../src/checker.ts";
import { lines } from "./proof-file.ts";

// Tamper with the statement, not the proof. Expression 3 is `A -> B`.
// Make the theorem claim that: "A implies B", with no reason given.
const forged = lines.map((l) => (l.startsWith('{"thm"') ? l.replace('"type":4', '"type":3') : l));

console.log("this book's kernel:");
checkExport(forged);

console.log("the full checker:");
const parser = new ExportParser();
const checker = new Checker();
for (const line of forged) {
  const step = tryStep(() => {
    const decl = parser.processLine(line);
    if (decl !== null) checker.addDecl(decl);
    return decl;
  });
  if (!step.ok) console.log(`refused (${step.error.kind === "refusal" ? step.error.code : "bug"})`);
}
