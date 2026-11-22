/**
 * mdBook preprocessor: make the chapters' code live.
 *
 * A chapter marks a runnable block with a comment naming its file:
 *
 *     <!-- live: tryit/ch01-1.ts -->        a snippet, with its output
 *     <!-- exercise: tryit/ch01-ex1.ts -->  a snippet with a gap to fill
 *
 * followed by the ```ts fence and a <details> block (the output, or a
 * solution). On github.com that is all there is: code, and an answer to
 * unfold. On the site this wraps the group in <div class="sandbox">,
 * which scripts/sandbox/sandbox.ts replaces with an editor. The static
 * blocks stay inside the div as the fallback when scripts are off.
 *
 * scripts/book-gates.ts checks that every such block equals its file
 * and prints what the chapter says. Configured in book.toml as
 * [preprocessor.sandbox].
 */
import { readFileSync } from "node:fs";

interface Chapter {
  content: string;
  sub_items?: BookItem[];
}
type BookItem = { Chapter: Chapter } | { PartTitle: string } | string;
interface Book {
  sections?: BookItem[];
  items?: BookItem[];
}

if (process.argv[2] === "supports") process.exit(0);

const [, book] = JSON.parse(readFileSync(0, "utf8")) as [unknown, Book];
const items = book.items ?? book.sections ?? [];

const attr = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\n", "&#10;");

const GROUP = /<!-- (live|exercise): (\S+) -->\n\n(```ts\n[\s\S]*?\n```\n\n<details>\n<summary>[^\n]*<\/summary>\n\n```(?:text|ts)\n([\s\S]*?)\n```\n\n<\/details>)/g;

let count = 0;
const rewrite = (list: BookItem[]): void => {
  for (const item of list) {
    if (typeof item !== "object" || !("Chapter" in item)) continue;
    item.Chapter.content = item.Chapter.content.replace(GROUP, (_all, kind: string, file: string, blocks: string, inner: string) => {
      count++;
      const extra =
        kind === "live"
          ? `data-expected="${attr(inner)}"`
          : `data-solution="${attr(file.replace(/\.ts$/, ".solution.ts"))}"`;
      return `<div class="sandbox${kind === "exercise" ? " exercise" : ""}" data-file="${attr(file)}" ${extra}>\n\n${blocks}\n\n</div>`;
    });
    rewrite(item.Chapter.sub_items ?? []);
  }
};
rewrite(items);
process.stderr.write(`mdbook-sandbox: ${count} live block(s)\n`);
process.stdout.write(JSON.stringify(book));
