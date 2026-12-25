/**
 * Regressions for holes this checker had until 2026-12-25
 * (docs/NOTEBOOK.md). The fixtures are arena files; see
 * tests/fixtures/README.md.
 */
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { checkFile } from "../src/main.ts";
import { ExportParser, ParseError, UnsupportedFormat } from "../src/export/parser.ts";
import { sha256 } from "../src/kernel/sha256.ts";

/** "accepted", or the code of the first refusal. */
async function verdict(path: string): Promise<string> {
  const failure = (await checkFile(path, false)).failures[0]?.failure;
  if (failure === undefined) return "accepted";
  return failure.kind === "refusal" ? failure.code : failure.kind;
}

describe("a file cannot choose what a literal or an operation means", () => {
  const cases: [file: string, code: string][] = [
    ["nat-as-def-lit", "literal"], // def Nat := something else, then a numeral
    ["nat-as-axiom-lit", "literal"],
    ["nat-swapped-ctor-order-lit", "literal"],
    ["unsafe-nat-false", "literal"], // unsafe def Nat : Prop := False
    ["unsafe-string-false", "literal"],
    ["str-wrong-ctor-lit", "literal"],
    ["nat-add-native", "typeMismatch"], // Nat.add n m := 0
    ["nat-lor-sampled", "typeMismatch"], // right on some inputs, wrong on others
    ["forged-nat-div-false", "typeMismatch"],
  ];
  for (const [file, code] of cases) {
    test(file, async () => {
      expect(await verdict(`tests/fixtures/${file}.ndjson`)).toBe(code);
    });
  }
});

describe("an opaque constant never unfolds", () => {
  for (const file of ["opaque-unread-arg", "opaque-unread-arg-def"]) {
    test(file, async () => {
      expect(await verdict(`tests/fixtures/${file}.ndjson`)).toBe("typeMismatch");
    });
  }
});

test("a small shared term with 2^60 leaves is checked, not walked", async () => {
  expect(await verdict("tests/fixtures/shared-type-let.ndjson")).toBe("accepted");
});

describe("the export format is read strictly", () => {
  const read = (line: string) => () => new ExportParser().processLine(line);

  test("natVal is decimal digits and nothing else", () => {
    // BigInt() takes the first four; succ(-1) = 0 would then prove False.
    for (const v of ['"-1"', '"0x10"', '""', '" 12 "', '"1e3"', "-1", "1.5", "9007199254740993", "null"]) {
      expect(read(`{"ie":0,"natVal":${v}}`)).toThrow(ParseError);
    }
    expect(read('{"ie":0,"natVal":"18446744073709551616"}')).not.toThrow();
  });

  test("indices are natural numbers", () => {
    for (const line of ['{"ie":-1,"bvar":0}', '{"ie":0,"bvar":-1}', '{"ie":0,"bvar":0.5}', '{"ie":0,"sort":-1}']) {
      expect(read(line)).toThrow(ParseError);
    }
  });

  test("strings are Unicode scalar values", async () => {
    expect(read('{"in":1,"str":{"pre":0,"str":"\\ud800"}}')).toThrow(ParseError);
    expect(read('{"ie":0,"strVal":"\\udc00\\ud800"}')).toThrow(ParseError);
    expect(read('{"ie":0,"strVal":"\\ud83d\\ude00"}')).not.toThrow();
    expect(await verdict("tests/fixtures/name-invalid-byte.ndjson")).toBe("parse");
  });

  test("U+2028 inside a string does not end the line", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "tean-")), "sep.ndjson");
    writeFileSync(file, '{"in":1,"str":{"pre":0,"str":"a\u2028b"}}\n');
    expect(await verdict(file)).toBe("accepted");
  });

  test("a format this parser does not know gets no verdict", async () => {
    const line = '{"meta":{"format":{"version":"3.2.0"}}}';
    expect(read(line)).toThrow(UnsupportedFormat);
    const file = join(mkdtempSync(join(tmpdir(), "tean-")), "new.ndjson");
    writeFileSync(file, `${line}\n`);
    expect(await verdict(file)).toBe("unsupported");
  });
});

test("sha256 agrees with the platform's, across block boundaries", () => {
  for (const s of ["", "abc", ...[54, 55, 56, 63, 64, 65, 119, 120].map((n) => "a".repeat(n)), "é→😀".repeat(200)]) {
    expect(sha256(s)).toBe(createHash("sha256").update(s).digest("hex"));
  }
});
