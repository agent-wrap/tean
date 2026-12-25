/**
 * Print the digests src/kernel/primitive.ts expects for `Nat.div`,
 * `Nat.mod`, `Nat.gcd` and `Nat.bitwise`, as a given export defines them.
 *
 *   bun run scripts/primitive-digests.ts <file.ndjson>
 *
 * Run it on an OFFICIAL export only: a digest in that table is a promise
 * that Lean itself wrote the definition.
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { ExportParser } from "../src/export/parser.ts";
import { Checker } from "../src/checker.ts";
import { definitionDigest } from "../src/kernel/primitive.ts";
import { Name } from "../src/kernel/name.ts";

const file = process.argv[2];
if (file === undefined) throw new Error("usage: bun run scripts/primitive-digests.ts <file.ndjson>");
const parser = new ExportParser();
const checker = new Checker();
const wanted = new Set(["div", "mod", "gcd", "bitwise"].map((n) => Name.simple("Nat", n)));
for await (const line of createInterface({ input: createReadStream(file, "utf8") })) {
  const decl = parser.processLine(line);
  if (decl === null) continue;
  checker.addDecl(decl);
  if (decl.kind === "def" && wanted.delete(decl.name)) {
    console.log(`${decl.name}: "${definitionDigest(checker.env, decl.name) ?? "none"}"`);
  }
  if (wanted.size === 0) break;
}
