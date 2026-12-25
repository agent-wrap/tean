/**
 * Fill in the chapters' code blocks from the files under book/tryit/.
 *
 * A chapter says where code goes with a one-line comment; this script
 * writes the fenced block (and, for runnable code, the output) after it:
 *
 *   <!-- live: tryit/ch01-1.ts -->          the file, then its real output
 *   <!-- exercise: tryit/ch01-ex1.ts -->    the file, then its .solution.ts
 *   <!-- excerpt: tryit/ch01.ts subst -->   one top-level declaration
 *                                           (or the first call of that name)
 *   <!-- quiz: quiz/ch04.txt recall -->     one section of a quiz file
 *
 * So the files are the only place code is written, a block in a chapter
 * cannot drift from the code that runs, and an output shown in a chapter
 * is one a program printed. scripts/book-gates.ts fails when a chapter
 * is not equal to its own regeneration.
 *
 * Run: bun run scripts/book-sync.ts   (rewrites book/ch*.md in place)
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const read = (p: string): string => readFileSync(p, "utf8").replace(/\n$/, "");

const outputs = new Map<string, string>();
/** Run a tryit file with bun and return what it printed. */
export function runFile(path: string): string {
  let out = outputs.get(path);
  if (out === undefined) {
    const r = spawnSync("bun", [path], { encoding: "utf8" });
    if (r.status !== 0) throw new Error(`${path} exited ${r.status}: ${r.stderr.slice(0, 300)}`);
    out = r.stdout.replace(/\n$/, "");
    outputs.set(path, out);
  }
  return out;
}

/** One top-level declaration, with the comment above it. Declarations in
 *  the tryit files are separated by blank lines and contain none. */
export function excerpt(path: string, name: string): string {
  const blocks = read(path).split(/\n\n+/);
  const re = new RegExp(`^(?:(?:export )?(?:function|const|let|type|interface|class) ${name}\\b|${name}\\()`, "m");
  const hit = blocks.find((b) => re.test(b.replace(/^\/\/.*\n/gm, "")));
  if (hit === undefined) throw new Error(`${path} has no top-level declaration named ${name}`);
  return hit;
}

export interface Question {
  text: string;
  options: { right: boolean; text: string; why: string }[];
}

/** One section of a quiz file. A section opens with "== name". In it,
 *  "? " starts a question, and "+ " (right) or "- " (wrong) an option:
 *  the option's text, " :: ", and why it is right or wrong. */
export function readQuiz(path: string, section: string): Question[] {
  const questions: Question[] = [];
  let inside = false;
  for (const line of read(path).split("\n")) {
    const text = line.slice(2).trim();
    if (line.startsWith("==")) inside = text === section;
    else if (!inside || line.trim() === "") continue;
    else if (line.startsWith("? ")) questions.push({ text, options: [] });
    else {
      const [option, why] = text.split(" :: ");
      const q = questions.at(-1);
      if (!/^[+-] /.test(line) || q === undefined || option === undefined || why === undefined) throw new Error(`${path}: cannot read "${line}"`);
      q.options.push({ right: line.startsWith("+"), text: option, why });
    }
  }
  if (questions.length === 0) throw new Error(`${path} has no questions under "== ${section}"`);
  return questions;
}

/** Inline code only: markdown is not read inside <summary>. */
const summaryHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replace(/`([^`]+)`/g, "<code>$1</code>");

/** Each option unfolds to its verdict, so a quiz needs no script and
 *  works on github.com too. */
function quizHtml(questions: Question[]): string {
  const option = (o: Question["options"][number]): string =>
    `<details class="${o.right ? "quiz-yes" : "quiz-no"}">\n<summary>${summaryHtml(o.text)}</summary>\n\n${o.right ? "✓ Right." : "✗ No."} ${o.why}\n\n</details>`;
  const body = questions.map((q, i) => `**${i + 1}.** ${q.text}\n\n${q.options.map(option).join("\n")}`);
  return `<div class="quiz">\n\n${body.join("\n\n")}\n\n</div>\n<!-- /quiz -->\n`;
}

const QUIZ = /<!-- quiz: (\S+) (\S+) -->\n(?:\n<div class="quiz">\n[\s\S]*?\n<!-- \/quiz -->\n)?/g;

const MARKER = /<!-- (live|exercise|excerpt): (\S+)(?: (\S+))? -->\n(?:\n```ts\n[\s\S]*?\n```\n(?:\n<details>\n[\s\S]*?\n<\/details>\n)?)?/g;

export function sync(text: string): string {
  const quizzed = text.replace(
    QUIZ,
    (_all, file: string, section: string) => `<!-- quiz: ${file} ${section} -->\n\n${quizHtml(readQuiz(`book/${file}`, section))}`,
  );
  return quizzed.replace(MARKER, (_all, kind: string, file: string, name: string | undefined) => {
    const path = `book/${file}`;
    if (!existsSync(path)) throw new Error(`${path} does not exist`);
    const head = `<!-- ${kind}: ${file}${name === undefined ? "" : ` ${name}`} -->\n\n`;
    if (kind === "excerpt") return `${head}\`\`\`ts\n${excerpt(path, name ?? "")}\n\`\`\`\n`;
    const code = `\`\`\`ts\n${read(path)}\n\`\`\`\n`;
    if (kind === "live") {
      return `${head}${code}\n<details>\n<summary>Output</summary>\n\n\`\`\`text\n${runFile(path)}\n\`\`\`\n\n</details>\n`;
    }
    const solution = path.replace(/\.ts$/, ".solution.ts");
    return `${head}${code}\n<details>\n<summary>A solution</summary>\n\n\`\`\`ts\n${read(solution)}\n\`\`\`\n\n</details>\n`;
  });
}

/** Every file a chapter's markers name: [kind, path]. */
export function markers(text: string): [kind: string, path: string][] {
  return [...text.matchAll(/<!-- (live|exercise|excerpt): (\S+)(?: \S+)? -->/g)].map((m) => [m[1] ?? "", `book/${m[2] ?? ""}`]);
}

if (import.meta.main) {
  for (const f of readdirSync("book").filter((n) => /^ch\d\d\.md$/.test(n))) {
    const path = `book/${f}`;
    const before = readFileSync(path, "utf8");
    const after = sync(before);
    if (after !== before) {
      writeFileSync(path, after);
      console.log(`synced ${path}`);
    }
  }
}
