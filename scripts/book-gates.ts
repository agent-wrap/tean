/**
 * The book's CI gates (see docs/BOOK.md). Every check is mechanical and
 * every failure names its file. Run: bun run scripts/book-gates.ts
 *
 * Gates:
 *  1. Thirteen chapters exist, each at most 250 lines of prose.
 *  2. Each chapter ends with a link to the next by its real title and
 *     filename, and every "Chapter N" mention points at a chapter that
 *     exists.
 *  3. Code: every chapter equals its own regeneration by
 *     scripts/book-sync.ts, so each code block is the file it names and
 *     each output is what that file prints. Every exercise starts
 *     unsolved and its solution solves it. An exercise marks the lines
 *     to change with TODO (the sandbox tints them) and its solution has
 *     none left. Every chapter but the map (chapter 12) has something to
 *     run and something to solve. Every file in book/tryit/ is clean
 *     under the type checker the sandbox runs in the browser.
 *  4. The rule registry (book/rules.json) resolves totally: src symbols,
 *     vendored kernel symbols, vendored thesis anchors, forgery artifacts
 *     and their flags in tests/forgery.test.ts and src/kernel/weaken.ts,
 *     and — for a rule marked `divergence` — a heading naming it in the
 *     divergences document.
 *  5. Rule citations: every [R: ID] in book/ and src/ exists in the
 *     registry, and in a chapter it links to its own appendix anchor.
 *  6. No forward references: each term in book/terms.json first occurs in
 *     or after its defining chapter.
 *  7. The generated pages are fresh: book/RULES.md from the registry,
 *     book/NOTATION.md from book/terms.json, book/SUMMARY.md from the
 *     chapter headings.
 *
 * Reference scanning is wrap-aware: chapters are scanned as joined text,
 * so a citation broken across a line wrap is still found.
 *
 * Gate 4 needs the vendored sources, which are not committed. On a fresh
 * clone this script says so in one line and stops, rather than reporting
 * every unresolvable citation as a separate failure.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import ts from "typescript";
import { makeChecker, collectLibs } from "./sandbox/typecheck.ts";
import { readLib } from "./sandbox/libs.ts";
import { basename } from "node:path";
import { generateRulesAppendix, loadRegistry } from "./gen-rules-appendix.ts";
import { generateNotationCard, loadTerms } from "./gen-notation-card.ts";
import { generateSummary } from "./gen-summary.ts";
import { sync, markers, readQuiz, runFile } from "./book-sync.ts";

// A fresh clone has no vendor/. Without it every registry citation fails
// at once, which reads like a broken project rather than a missing step.
const VENDOR_WITNESSES = ["vendor/lean4-type_checker.cpp", "vendor/lean-type-theory"];
const missingVendor = VENDOR_WITNESSES.filter((p) => !existsSync(p));
if (missingVendor.length > 0) {
  console.error(`vendor sources absent (${missingVendor[0] ?? ""}); run: scripts/fetch-vendor-sources.sh`);
  process.exit(1);
}

let failures = 0;
function fail(msg: string): void {
  failures++;
  console.error(`GATE FAIL: ${msg}`);
}

function read(path: string): string {
  return readFileSync(path, "utf8");
}

const CHAPTER_COUNT = 13;
const chapterPaths = Array.from({ length: CHAPTER_COUNT }, (_, i) => `book/ch${String(i + 1).padStart(2, "0")}.md`);

interface Chapter {
  path: string;
  num: number;
  text: string;
  joined: string; // wrap-aware: newlines become spaces
  prose: string; // wrap-aware, with fenced blocks removed
  title: string;
}

/** The cap is on PROSE, which is what a reader has to hold in their head.
 *  Code blocks are generated from files and held to their own standard
 *  (gate 3), so counting their lines here would only push authors toward
 *  showing less code. */
const PROSE_CAP = 250;
const stripFences = (s: string): string => s.replace(/```[\s\S]*?```/g, "").replace(/<div class="quiz">[\s\S]*?<!-- \/quiz -->/g, "");

const chapters: Chapter[] = [];
for (const [i, path] of chapterPaths.entries()) {
  if (!existsSync(path)) {
    fail(`${path} does not exist`);
    continue;
  }
  const text = read(path);
  const lines = text.split("\n");
  const proseLines = stripFences(text).split("\n").length - 1;
  if (proseLines > PROSE_CAP) fail(`${path} has ${proseLines} prose lines (cap: ${PROSE_CAP})`);
  const h1 = /^# Chapter (\d+) — (.+)$/.exec(lines[0] ?? "");
  if (h1 === null || Number(h1[1]) !== i + 1) {
    fail(`${path} first line must be "# Chapter ${i + 1} — <title>"`);
    continue;
  }
  // Joined text is wrap-aware: line breaks and quote-block markers
  // disappear, so a reference split across wrapped lines is still seen.
  const joined = text.replace(/\n>?\s*/g, " ");
  chapters.push({
    path,
    num: i + 1,
    text,
    joined,
    prose: stripFences(text).replace(/\n>?\s*/g, " "),
    title: h1[2] ?? "",
  });
}

// Gate 2: a resolving next-chapter link, and no dangling
// cross-reference. The link is checked as a link, not as prose: a chapter
// that renames itself breaks the previous chapter's footer, and CI says so.
for (const ch of chapters) {
  if (ch.num < CHAPTER_COUNT) {
    const next = chapters.find((c) => c.num === ch.num + 1);
    if (next !== undefined) {
      const expected = `[Chapter ${next.num} — ${next.title}](${basename(next.path)})`;
      if (!ch.joined.includes(expected)) fail(`${ch.path} must end with the link ${expected}`);
    }
  }
  // Every "Chapter N" mention must point at a chapter that exists.
  for (const m of ch.joined.matchAll(/[Cc]hapter (\d+)/g)) {
    const n = Number(m[1]);
    if (n < 1 || n > CHAPTER_COUNT) fail(`${ch.path} references chapter ${n}, which does not exist`);
  }
}

// Gate 3: the code in a chapter is the code in book/tryit/, and it does
// what the chapter says. book-sync.ts regenerates every marked block and
// every output; a chapter that differs from its regeneration is stale.
const MAP_CHAPTER = 12; // "What Lean adds": a map, with nothing to run
for (const ch of chapters) {
  let fresh: string;
  try {
    fresh = sync(ch.text);
  } catch (err) {
    fail(`${ch.path}: ${(err as Error).message}`);
    continue;
  }
  if (fresh !== ch.text) fail(`${ch.path} is stale against book/tryit (run: bun run scripts/book-sync.ts)`);
  const marked = markers(ch.text);
  for (const [kind, path] of marked) {
    if (kind !== "exercise") continue;
    const solution = path.replace(/\.ts$/, ".solution.ts");
    const source = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
    try {
      if (!source(path).includes("TODO")) fail(`${path} has no TODO marking where to type`);
      if (source(solution).includes("TODO")) fail(`${solution} still has a TODO in it`);
      const before = runFile(path);
      if (!before.includes("✗")) fail(`${path} does not start unsolved (no ✗ in its output)`);
      const after = runFile(solution);
      if (!after.includes("✓") || after.includes("✗")) fail(`${solution} does not solve the exercise`);
    } catch (err) {
      fail((err as Error).message);
    }
  }
  // Every chapter ends with a quiz, and from chapter 2 on opens with two
  // questions about earlier ones. One right option each, and every option
  // says why.
  for (const [section, min, max] of [["recall", 2, 2], ["check", 3, 4]] as const) {
    if (section === "recall" && ch.num === 1) continue;
    const file = `quiz/${basename(ch.path, ".md")}.txt`;
    if (!ch.text.includes(`<!-- quiz: ${file} ${section} -->`)) {
      fail(`${ch.path} has no "${section}" quiz`);
      continue;
    }
    const questions = readQuiz(`book/${file}`, section);
    if (questions.length < min || questions.length > max) fail(`${file}: "${section}" has ${questions.length} questions (wanted ${min} to ${max})`);
    for (const q of questions) {
      if (q.options.filter((o) => o.right).length !== 1) fail(`${file}: "${q.text}" needs exactly one right option`);
      if (q.options.length < 3) fail(`${file}: "${q.text}" needs at least three options`);
    }
  }
  if (ch.num !== MAP_CHAPTER) {
    if (!marked.some(([k]) => k === "live")) fail(`${ch.path} has nothing to run`);
    if (!marked.some(([k]) => k === "exercise")) fail(`${ch.path} has no exercise`);
  }
}

// The place of the right option must not give it away.
{
  const places = new Map<number, number>();
  let total = 0;
  for (const name of readdirSync("book/quiz")) {
    for (const section of name === "ch01.txt" ? ["check"] : ["recall", "check"]) {
      for (const q of readQuiz(`book/quiz/${name}`, section)) {
        const place = q.options.findIndex((o) => o.right);
        places.set(place, (places.get(place) ?? 0) + 1);
        total++;
      }
    }
  }
  for (const [place, n] of places) if (n > total / 2) fail(`quizzes: option ${place + 1} is the right one in ${n} of ${total} questions`);
}

// The sandbox type-checks in the browser with scripts/sandbox/typecheck.ts.
// Every snippet must be clean under it, or a reader sees errors in code
// they have not touched.
{
  const dir = new URL("../book/tryit/", import.meta.url);
  const files: Record<string, string> = {};
  for (const name of readdirSync(dir)) if (name.endsWith(".ts")) files[`tryit/${name}`] = readFileSync(new URL(name, dir), "utf8");
  for (const p of makeChecker(ts, collectLibs(readLib))(files)) fail(`${p.path}:${p.line}:${p.col} sandbox type error: ${p.message}`);
}

// Gate 4: the registry resolves totally.
interface Cite {
  file: string;
  symbol?: string;
  anchor?: string;
}
interface Rule {
  id: string;
  statement: string;
  thesis: Cite | null;
  kernel: Cite;
  src: Cite;
  forgery?: { flag: string; artifact: string };
  divergence?: { summary: string; doc: string };
}
const registry = (JSON.parse(read("book/rules.json")) as { rules: Rule[] }).rules;
const ruleIds = new Set(registry.map((r) => r.id));
if (registry.length !== ruleIds.size) fail("book/rules.json has duplicate rule ids");

// A symbol citation must name the file that DEFINES the symbol, not one
// that merely calls it, and must match the whole identifier. Three real
// errors hid behind a plain substring test: a symbol that existed only
// inside a longer name (nat_lit_ext in is_nat_lit_ext), and two defined
// in a different vendored file than the one cited. The match therefore
// requires the symbol to open a definition: start of line, optional
// return type / qualifiers, then the symbol and its parameter list.
// The symbol must open a definition: a line start, an optional return
// type or qualifier chain (which may not contain "=", "(" or ";", so a
// call is not mistaken for a definition), a word boundary, then the
// symbol and its parameter list.
const STATEMENT_KEYWORDS = "return|if|while|for|else|throw|new|case|switch|do|delete";
function definesSymbol(text: string, symbol: string): boolean {
  const esc = symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(
    `(?:^|\\n)[ \\t]*(?!(?:${STATEMENT_KEYWORDS})\\b)(?:[A-Za-z_][\\w:<>&*,\\s]*(?<![\\w]))?${esc}\\s*\\(`,
  );
  return re.test(text);
}

function checkCite(id: string, what: string, cite: Cite): void {
  if (!existsSync(cite.file)) {
    fail(`${id}: ${what} file missing: ${cite.file} (run scripts/fetch-vendor-sources.sh?)`);
    return;
  }
  const text = read(cite.file);
  if (cite.symbol !== undefined && cite.symbol !== "") {
    if (!definesSymbol(text, cite.symbol)) {
      const calledOnly = text.includes(cite.symbol);
      fail(
        `${id}: ${what} "${cite.symbol}" is ${calledOnly ? "present but not defined" : "not found"} in ${cite.file}` +
          (calledOnly ? " (a call site or a longer identifier is not a definition)" : ""),
      );
    }
    return;
  }
  const anchor = cite.anchor ?? "";
  if (anchor !== "" && !text.includes(anchor)) {
    fail(`${id}: ${what} anchor "${anchor}" not found in ${cite.file}`);
  }
}

const weakenSrc = read("src/kernel/weaken.ts");
const forgeryTests = read("tests/forgery.test.ts");
const divergenceDocs = new Set<string>();
for (const r of registry) {
  checkCite(r.id, "src", r.src);
  checkCite(r.id, "kernel", r.kernel);
  if (r.thesis !== null) checkCite(r.id, "thesis", r.thesis);
  if (r.forgery !== undefined) {
    if (!existsSync(r.forgery.artifact)) fail(`${r.id}: forgery artifact missing: ${r.forgery.artifact}`);
    if (!weakenSrc.includes(`"${r.forgery.flag}"`)) fail(`${r.id}: flag ${r.forgery.flag} not in src/kernel/weaken.ts`);
    if (!forgeryTests.includes(r.forgery.flag)) fail(`${r.id}: flag ${r.forgery.flag} not tested in tests/forgery.test.ts`);
  }
  // A documented divergence must be documented: the named file needs a
  // heading for this rule, so "we match the kernel except here" is a
  // claim the build can check rather than a claim the author remembers.
  if (r.divergence !== undefined) {
    divergenceDocs.add(r.divergence.doc);
    if (!existsSync(r.divergence.doc)) {
      fail(`${r.id}: divergence doc missing: ${r.divergence.doc}`);
    } else if (!new RegExp(`^## ${r.id}\\b`, "m").test(read(r.divergence.doc))) {
      fail(`${r.id}: ${r.divergence.doc} has no "## ${r.id}" heading`);
    }
  }
}
// ...and the other direction: no heading there for a rule that is not
// marked divergent in the registry.
const divergentIds = new Set(registry.filter((r) => r.divergence !== undefined).map((r) => r.id));
for (const doc of divergenceDocs) {
  for (const m of read(doc).matchAll(/^## ([A-Z][A-Z0-9-]+)\b/gm)) {
    const id = m[1] ?? "";
    if (!divergentIds.has(id)) fail(`${doc} documents "${id}", which no registry rule marks as divergent`);
  }
}

// Gate 5: every citation names a registered rule. The appendix lists
// every rule, so a chapter cites one only where the reader needs it.
for (const ch of chapters) {
  for (const m of ch.joined.matchAll(/\[R: ([A-Z0-9-]+)\]/g)) {
    const id = m[1] ?? "";
    if (!ruleIds.has(id)) fail(`${ch.path} cites unknown rule [R: ${id}]`);
  }
}
const srcFiles = ["src/checker.ts", "src/kernel/tc.ts", "src/kernel/inductive.ts"];
for (const f of srcFiles) {
  for (const m of read(f).matchAll(/\[R: ([A-Z0-9-]+)\]/g)) {
    if (!ruleIds.has(m[1] ?? "")) fail(`${f} cites unknown rule [R: ${m[1] ?? ""}]`);
  }
}

// Gate 6: no forward references.
// Chapter titles are exempt: a title names its own subject, so the
// heading "Chapter 8 — Structures and projections" must not count as a
// use of "structure".
const titles = chapters.map((c) => `Chapter ${c.num} — ${c.title}`);
const withoutTitles = (s: string): string => titles.reduce((acc, t) => acc.split(t).join(" "), s);
const terms = loadTerms();
let exempt = 0;
for (const [term, entry] of Object.entries(terms)) {
  if (entry.chapter < 1 || entry.chapter > CHAPTER_COUNT) {
    fail(`term "${term}" names chapter ${entry.chapter}, which does not exist`);
  }
  // An opt-out must say why, so it stays an argued exception rather than
  // a quiet way to make the gate green.
  if (entry.gate === false) {
    exempt++;
    if ((entry.gateNote ?? "").length < 20) fail(`term "${term}" opts out of the gate without a gateNote`);
    continue;
  }
  const re = new RegExp(`(?<![A-Za-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i");
  for (const ch of chapters) {
    if (re.test(withoutTitles(ch.joined))) {
      if (ch.num < entry.chapter) {
        fail(`term "${term}" (defined in chapter ${entry.chapter}) first appears in ${ch.path}`);
      }
      break;
    }
  }
}

// Gate 7: the appendix is fresh, and every citation is a link to its own
// anchor (the registry's reader-facing face; see book/RULES.md).
const appendixPath = "book/RULES.md";
if (!existsSync(appendixPath)) {
  fail(`${appendixPath} missing (run: bun run scripts/gen-rules-appendix.ts)`);
} else if (read(appendixPath) !== generateRulesAppendix(loadRegistry())) {
  fail(`${appendixPath} is stale (run: bun run scripts/gen-rules-appendix.ts)`);
}
// Prose only: inside a code block a rule tag is a source comment, in
// the same style src/ uses, and markdown links do not belong in code.
for (const ch of chapters) {
  for (const m of ch.prose.matchAll(/\[R: ([A-Z0-9-]+)\]\(([^)]*)\)/g)) {
    const id = m[1] ?? "";
    const target = m[2] ?? "";
    if (target !== `RULES.md#${id.toLowerCase()}`) {
      fail(`${ch.path} citation [R: ${id}] links to "${target}", expected RULES.md#${id.toLowerCase()}`);
    }
  }
  for (const m of ch.prose.matchAll(/\[R: ([A-Z0-9-]+)\](?!\()/g)) {
    fail(`${ch.path} citation [R: ${m[1] ?? ""}] is not linked to the appendix`);
  }
}

// ...the notation card is a fresh generation from the term table...
const notationPath = "book/NOTATION.md";
if (!existsSync(notationPath)) {
  fail(`${notationPath} missing (run: bun run scripts/gen-notation-card.ts)`);
} else if (read(notationPath) !== generateNotationCard(terms)) {
  fail(`${notationPath} is stale (run: bun run scripts/gen-notation-card.ts)`);
}

// ...and the site's table of contents is a fresh generation from the
// chapters' own headings. mdBook treats SUMMARY.md as the truth, so a
// stale entry would build a stub page instead of failing.
const summaryPath = "book/SUMMARY.md";
if (!existsSync(summaryPath)) {
  fail(`${summaryPath} missing (run: bun run scripts/gen-summary.ts)`);
} else if (read(summaryPath) !== generateSummary()) {
  fail(`${summaryPath} is stale (run: bun run scripts/gen-summary.ts)`);
}

if (failures > 0) {
  console.error(`\n${failures} gate failure(s).`);
  process.exit(1);
}
console.log(
  `book gates: all green (${chapters.length} chapters, ${registry.length} rules, ` +
    `${Object.keys(terms).length} terms, ${exempt} gate-exempt, ${divergentIds.size} documented divergence(s))`,
);
