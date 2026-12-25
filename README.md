# tean

A Lean 4 proof checker written in TypeScript, and an interactive
thirteen-chapter book about building one.

Lean's kernel is the part of a proof assistant that has to be right. The
editor, the elaborator, the tactic engine and the compiler are all allowed
to emit unsound output, because each of them has to hand its result to the
kernel before anything is believed.

---

## The book

**Read it at [agent-wrap.github.io/tean](https://agent-wrap.github.io/tean/)**, or
[start at book/ch01.md](book/ch01.md) in the repository. Thirteen short
chapters for a software engineer who knows TypeScript and has never
opened a proof assistant.

The reader builds a small kernel of their own, one node and one rule at
a time: a lambda-calculus interpreter, a type checker, an interpreter
inside the checker, data types and recursors. In chapter 10 that kernel
accepts a proof that a function meets its spec for every input. The
last three chapters forge proofs against it, map what Lean's kernel
adds, and run one Lean export file through two separate checkers.

On the site every code block is live: an editor, a Run button, and the
files it imports as tabs, all running in the browser. Chapters ask the
reader to predict an output, to break a rule and see what gets through,
and to fill small gaps that check themselves.

All of the book's code is in `book/tryit/`. `scripts/book-sync.ts`
writes each chapter's code blocks and outputs from those files, and
`scripts/book-gates.ts` fails CI when a chapter differs from its
regeneration, when an exercise's solution does not solve it, or when a
chapter uses a term before the chapter that defines it.

**[docs/BOOK.md](docs/BOOK.md)** describes how the book is put together.
**[book/RULES.md](book/RULES.md)** is the appendix for the full checker
in `src/`: every rule, with pinned links to Carneiro's thesis, the Lean
kernel source, and the code. A rule's citation resolves only if the
cited file *defines* the cited symbol.

---

## Run the proof checker yourself

Four steps, each larger than the last. Every command below was run before
this file was committed.

### 1. Thirty seconds, no setup

Open [the book](https://agent-wrap.github.io/tean/) and press Run on
any code block. Or, in a clone, run the book's own kernel on its
capstone proof:

```sh
bun book/tryit/ch10-5.ts
# double 3 == 6 : true
# spec          : (n : Nat) -> Eq Nat (double n) (add n n)
# theorem double_spec          : accepted
```

### 2. The repository

```sh
devbox shell    # provides bun, node, elan
bun install
bun check       # typecheck: tsc, strict, erasable syntax only
bun test        # 75 tests, 1336 assertions
```

### 3. One real proof, and one forgery

Fetch the Arena's test suite. This is the September 2026 round, 122
valid proofs and 71 invalid ones:

```sh
mkdir -p vendor
curl -fsSL -o /tmp/arena.tar.gz https://arena.lean-lang.org/round/2026-09/lean-arena-tests.tar.gz
tar -xzf /tmp/arena.tar.gz -C vendor

./run.sh vendor/good/init-prelude.ndjson          # silent, exit 0, 0.37 s
./run.sh vendor/bad/tutorial/054_indNeg.ndjson    # prints the refusal, exit 1
```

Exit codes follow the Arena convention: 0 accept, 1 reject, 2 decline,
anything else is a bug in the checker. A clean accept prints nothing,
because that is what the Arena harness expects.

The checker follows the rules of Lean 4.34.1 and reads export format 3.1.
Newer rounds use format 3.2 and the rules of Lean 4.38. It declines those
files (exit 2) instead of judging them by the wrong rules.

### 4. The whole suite, and a real Lean library

```sh
bun run arena     # the whole suite
bun run verify    # everything CI runs, book gates included
```

For the real corpora you need a Lean toolchain. `docs/NOTEBOOK.md`
(2026-10-16) records the exact steps: elan at v4.34.1, `lean4export`
pinned to it, a scaffold project importing `Init` or `Std`.

---

## What is measured

Every number here traces to a dated entry in `docs/NOTEBOOK.md`, with the
command that produced it.

| | result |
|---|---|
| Arena suite, round 2026-09 | 193 of 193: 122 valid proofs accepted, 71 invalid ones refused |
| Lean `init` library (347 MB) | 58,170 declarations, all accepted |
| Lean `std` library (596 MB) | 101,286 declarations, all accepted |

One arena file, `magma-list-deep-n36`, needs more than the 16 GB heap the
entry point sets, so the usual run leaves it out:

```sh
bun run arena --timeout 300 --jobs 4 --exclude magma-list-deep-n36   # 192/192
TEAN_WORKER_HEAP_MB=48000 ./run.sh vendor/good/perf/magma-list-deep-n36.ndjson
```

Other checkers pass that file inside 10 GB. Bytes per expression node is
an open problem here.

There is no speed comparison with Lean's kernel in this table. An earlier
version had one, and it did not reproduce. `docs/NOTEBOOK.md`
(2026-12-25) says what happened.

## Layout

- `src/kernel/` names, levels, expressions, environment, type checker,
  inductive validation, quotients
- `src/export/` the NDJSON parser for `lean4export` files
- `src/checker.ts`, `src/main.ts` declaration admission and the CLI
- `book/` thirteen chapters, their code in `book/tryit/`, the rule
  registry, the notation card, the forgeries
- `scripts/sandbox/` the in-browser editor and runner the site uses
- `docs/NOTEBOOK.md` the measurement record. Every number in every
  document in this repository traces to an entry here.
- `docs/DIVERGENCES.md` every deliberate behavioural difference from the
  C++ kernel, with its reasoning and its evidence
- `docs/BOOK.md` how the book is put together and gated
- `docs/PLAN.md` the original plan for the book, kept as history

---

## Future work

The point of this repository is that reimplementing a component teaches
you what reading about it cannot. The kernel is the smallest component
worth doing that way. It is not the only one.

### Other Lean components worth reimplementing

Roughly in order of how much they teach per line of code.

- **The exporter, not the checker.** Write your own `lean4export`. You
  meet the term representation from the producing side, where its
  irregularities are hardest to avoid.
- **The pretty-printer and delaborator.** Terms back to readable syntax.
  Much shorter than a checker, and it forces you to understand implicit
  arguments and binder naming, which most tutorials omit.
- **`Decidable` and `decide`.** The bridge from a proposition to a
  computation. Small, self-contained, and the clearest short answer to
  why a proof can be a program.
- **`simp`.** Term rewriting with a discrimination tree index. The first
  place where performance engineering and logic meet.
- **The metavariable context and `MetaM`.** Goals, assignment,
  instantiation. This is the machinery the kernel deliberately does not
  have, and the reason it stays small.
- **The unifier and the elaborator.** Why the kernel is 6,000 lines and
  the elaborator is orders of magnitude larger. Higher-order unification
  is where the difficulty resides.
- **The macro and syntax system.** A Pratt parser that users extend at
  compile time, in the language itself.
- **`BVDecide`.** A SAT solver emits an LRAT certificate and the kernel
  re-checks it. The clearest example in the whole system of "do not trust
  the tool, check the artifact".
- **The `.olean` module format and import resolution.** Routine work, and
  immediately useful if you want to read a Lean build without running
  Lean.
- **The compiler path**, lcnf down to C. Explicitly outside the trusted
  core, which makes it a good place to see where the trust boundary is
  drawn and why.

### Tools that help you understand how Lean works

Start interactive, then go to source.

- **[Visual Lean](https://leangame.autumnofautumn.com)** runs Lean in your
  browser over WASM and rebuilds the Natural Number Game as a graphical
  interface. Prove arithmetic from the axioms with nothing installed.
  Designed and directed by Autumn Mapes, advised by Timothy Gowers, Miles
  Cranmer and Matthew Colbrook, with contributors from the original
  Natural Number Game.
- **[The Lean 4 Game server](https://adam.math.hhu.de/)** hosts the
  Natural Number Game and several others.
- **[live.lean-lang.org](https://live.lean-lang.org/)** is a full Lean
  editor in a tab. No toolchain.
- **[The Lean Kernel Arena](https://arena.lean-lang.org/)** benchmarks
  independent kernels against a shared suite, and ships the suite. Its
  invalid tests are named after the exact traps a new kernel falls into.
  Download it and point your own code at it.
- **[loogle](https://loogle.lean-lang.org/)** searches mathlib by the
  shape of a type rather than by name.

### Other people's kernels, to read against your own

- **[lean4lean](https://github.com/digama0/lean4lean)** by Mario Carneiro:
  the Lean kernel in Lean, with a formal metatheory development alongside
  it. Paper: [arXiv:2403.14064](https://arxiv.org/abs/2403.14064).
- **[nanoda_lib](https://github.com/ammkrn/nanoda_lib)** in Rust, and
  **[nanoclo](https://github.com/sgraf812/nanoclo)**, a fork exploring
  delayed instantiation.
- **[trepplein](https://github.com/gebner/trepplein)** by Gabriel Ebner, a
  Lean 3 checker in Scala. Older, and short enough to read in a sitting.
- **[lean4export](https://github.com/leanprover/lean4export)**, the
  official exporter. The input format every external checker reads.

### Reading

- **[Type Checking in Lean 4](https://ammkrn.github.io/type_checking_in_lean4/)**
  covers the same ground as this book's chapters 1 to 10, from the other
  direction. Read it against ours and find where we disagree.
- **[The Type Theory of Lean](https://github.com/digama0/lean-type-theory)**,
  Carneiro's thesis. The authority `book/rules.json` cites.
- **[Theorem Proving in Lean 4](https://leanprover.github.io/theorem_proving_in_lean4/)**
  for using Lean rather than building it.
- **[Functional Programming in Lean](https://lean-lang.org/functional_programming_in_lean/)**
  for Lean as a programming language.
- **[Metaprogramming in Lean 4](https://leanprover-community.github.io/lean4-metaprogramming-book/)**
  for everything above the kernel, which is most of the components listed
  above.
- **[The Lean Zulip](https://leanprover.zulipchat.com/)**, where the
  people who wrote all of this will answer a specific question.
