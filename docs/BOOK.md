# How the book is built

Maintainer notes for [the book](../book/README.md): who it is for, how
a chapter is put together, where its code lives, and the CI gates in
`../scripts/book-gates.ts`. None of this is reader-facing.

## The reader and the goal

A software engineer who knows TypeScript and has never opened a proof
assistant. They want to know how a proof checker works, Lean's in
particular, because proof checkers are how software gets formally
verified. The book is done with them when they have built a small
kernel, used it to prove a program meets a spec, and can say what an
"accepted" verdict does and does not establish.

The book is a course, not a report on this repository. Benchmarks,
arena standings and the history of the port live in `NOTEBOOK.md` and
the top-level README.

## The shape

Thirteen chapters in five parts:

- **Terms** (1–2): the untyped calculus, then indices for names.
- **Types** (3–5): the arrow, one grammar for terms and types,
  propositions as types.
- **The kernel** (6–7): `whnf`, then `infer` and `defEq`.
- **Data** (8–10): inductive declarations, the derived recursor and
  iota, and a program proved against its spec.
- **Trust** (11–13): forgeries against the reader's own kernel, a map
  of what Lean's kernel adds, and one export file through two checkers.

One kernel grows through chapters 4 to 11. It is never swapped for a
toy model of the next idea.

## How a chapter is put together

A chapter is a sequence of numbered steps, each one idea, each ending
in something the reader does:

- **predict, then run**: a question in the prose ("which of these is
  refused?") followed by a live block that answers it;
- **break it**: an edit to the kernel that removes one rule, so the
  reader sees what the rule was for;
- **an exercise**: a block with a gap, which reports ✓ or ✗ by itself
  and has a solution one click away.

A chapter opens with what the reader will build and two questions about
earlier chapters. It closes with a short quiz and "What you have". A
wrong option in a quiz is a slip a reader really makes, and its text says
why it is one. Where a rule moves a term through several steps, a live
block prints every step. Chapter 12 is the exception: it is a map and has nothing to
run.

Writing rules:

- Code first, then the name for it, then the notation, if any.
- Reach for what the reader knows: a discriminated union, a generic, a
  `reduce`, structural typing, `never`, type erasure.
- Short sentences and plain words. No Lean syntax in chapters 1–12.
- The book describes the kernel and the theory as they are. It is not
  a development diary.

## Where the code lives

All code is in `../book/tryit/`. A chapter never contains
hand-written code or hand-written output. It contains markers:

```text
<!-- live: tryit/ch04-2.ts -->          the file, then what it prints
<!-- exercise: tryit/ch04-ex1.ts -->    the file, then ch04-ex1.solution.ts
<!-- excerpt: tryit/kernel1.ts infer -->  one top-level declaration
<!-- quiz: quiz/ch04.txt check -->       one section of a quiz file
```

`bun run scripts/book-sync.ts` writes the fenced blocks and outputs
after each marker by reading and running the files. Edit a file, run
the script, commit both.

The files:

- `ch01.ts`, `ch02.ts`, `ch03.ts`: each early chapter's whole program.
- `terms.ts`: the grammar from chapter 4 on, with `lift`,
  `instantiate`, `abstract`, the named builders and `show`.
- `kernel1.ts` (chapters 4–5), `kernel2.ts` (6–7), `kernel3.ts` (8 on):
  the kernel at three stages. Each is complete by itself. They repeat
  each other on purpose, so a reader sees one whole file per stage.
- `nat.ts`, `add.ts`, `eq.ts`, `succ-add.ts`: declarations that later
  chapters share.
- `chNN-K.ts`: the Kth live block of chapter NN. `chNN-exK.ts` and
  `chNN-exK.solution.ts`: an exercise and its solution.
- `proof-file.ts`, `export-reader.ts`: chapter 13's export file and
  the reader for it.

Top-level declarations in these files are separated by blank lines and
contain none, because that is how `excerpt` finds where one ends.

An exercise prints a line with ✓ when solved and ✗ when not, and has
`TODO` on every line the reader is meant to change. The sandbox tints
those lines. That is the whole protocol between an exercise and the
sandbox.

## The live sandbox

On github.com a chapter is static: code, then a `<details>` block with
the output or the solution. On the site every `live` and `exercise`
block is an editor.

- `../scripts/mdbook-sandbox.ts` is an mdBook preprocessor. It wraps
  each marked group in `<div class="sandbox" data-file=...>`.
- `../scripts/sandbox/sandbox.ts` runs in the browser. It fetches the
  file and everything it imports (mdBook copies `tryit/` to the site),
  shows each as a tab in a CodeMirror editor, strips types with
  sucrase, and runs the result in a Web Worker with a five-second
  limit. It compares the output with the chapter's.
- A block that imports from `../../src/` gets the real checker:
  `../scripts/sandbox/kernel-entry.ts` bundled as
  `book/sandbox/tean-kernel.js`.

- `../scripts/sandbox/typecheck-worker.ts` is the TypeScript compiler
  in a second worker (`typecheck.js`, 4 MB, with `ts-libs.json`). It
  loads on the first edit or run, not with the page. Type errors are
  underlined in the editor and listed above the output. They do not
  stop a run, because breaking the kernel and running it anyway is
  part of the book. The options are the repository's tsconfig without
  the unused-binding checks. An import from `../../src/` is typed
  `any`: those sources are not on the site.
- The editor is wider than the prose column where the window allows,
  and wraps what still does not fit.

`bun run book:sandbox` builds the bundles into `book/sandbox/`, which
is not committed. `bun run book:site` builds them and then the site.

## The gates (`../scripts/book-gates.ts`, run in CI)

1. Thirteen chapters, 250 lines of prose each at most.
2. Each chapter ends with a link to the next by its real title, and
   every chapter cross-reference resolves.
3. Every chapter equals its own regeneration by `book-sync.ts`. Every
   exercise starts unsolved, marks where to type with `TODO`, and its
   solution solves it. Every chapter but 12 has something to run and
   an exercise. Every file in `tryit/` is clean under the type checker
   the sandbox runs (`../scripts/sandbox/typecheck.ts`).
4. The rule registry resolves totally (below). On a fresh clone, run
   `../scripts/fetch-vendor-sources.sh` first; `vendor/` is not
   committed.
5. Every `[R: ID]` citation names a registered rule and links to its
   own anchor in the appendix.
6. No term is used before the chapter that defines it
   ([terms.json](../book/terms.json)).
7. [RULES.md](../book/RULES.md), [NOTATION.md](../book/NOTATION.md) and
   [SUMMARY.md](../book/SUMMARY.md) equal fresh generations.

## The rule registry

[rules.json](../book/rules.json) maps every formal rule of the full
kernel to:

- the **thesis** (Carneiro, *The Type Theory of Lean*) by a literal
  anchor in the vendored LaTeX source;
- the **Lean 4 kernel** (githash `5045d005`) by a symbol in the
  vendored C++ file;
- **this repository's checker** by a symbol in `src/`;
- for soundness rules, a **forgery**: an export in
  [forgeries/](../book/forgeries/) that the checker refuses and a
  checker with exactly that rule disabled accepts
  (`../tests/forgery.test.ts`);
- where `src/` deliberately does not match the C++ kernel, an entry in
  [`DIVERGENCES.md`](DIVERGENCES.md).

[RULES.md](../book/RULES.md) is generated from it and is the book's
appendix. The chapters do not cite rules inline. Chapter 12 points at
the appendix for readers moving on to the full kernel.

## What is not claimed

Nobody has watched a reader work through this version. The step
structure follows what is known to work for technical tutorials
(worked examples next to practice, prediction before running, small
auto-checked exercises), but whether these chapters teach is an open
row in the notebook until real readers have tried them.
