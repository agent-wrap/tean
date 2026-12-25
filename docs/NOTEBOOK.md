# Notebook

The rule: every measurement, every guess, and every wrong guess goes here on
the day it happens, with the command that produced it and the number it
produced. The book is written from this file. A mirror of this file lives
outside the repository.

Entry format: date, what I asked, the command, the number, what it means.

---

## 2026-10-15 — The arena is real, and it ships the tests

Asked: does the Lean Kernel Arena exist, and what does it provide?

- Fetched <https://arena.lean-lang.org/>. It exists. It claims 127 good tests
  and 72 bad tests in `lean-arena-tests.tar.gz`.
- `curl -sL -o vendor/lean-arena-tests.tar.gz https://arena.lean-lang.org/lean-arena-tests.tar.gz`
  → 3,659,724 bytes, gzip, dated 2026-10-15.
- `find vendor -type f ! -name "*.tar.gz" | wc -l` → 201 files after extract,
  in `good/` and `bad/`, with subdirectories `tutorial`, `corner-cases`,
  `other`, `perf`, `bugs`, and one `good/init-prelude.ndjson`.

Meaning: I do not need to build a Lean toolchain to get real input today. The
arena tarball is the ground truth and the red team in one download.

## 2026-10-15 — The export format is NDJSON, and the bytes agree with the doc

Asked: what format does lean4export write now?

- `vendor/format_ndjson.md` from the lean4export repository: version 3.1.0,
  one JSON object per line after a `meta` header.
- `head -c 1500 vendor/good/init-prelude.ndjson` → the real bytes agree with
  the document. Facts the bytes add:
  - Key order inside an object varies. A parser must not depend on it.
  - Name index 0 is the anonymous name. Level index 0 is zero. Both are
    implicit, never declared.
  - `natVal` is a JSON string, not a number. Big literals will not fit a
    JS number, so the parser must use `BigInt`.
  - Exporter was Lean 4.34.1, githash 5045d0056413266e57c625dcd7c365b10e377c52.
- `wc -l vendor/good/init-prelude.ndjson` → 64,110 lines.

Meaning: the prompt said NDJSON and the prompt was right, but the old build
read a line-based text format. The parser is new work, not a port.

## 2026-10-15 — Ground truth for the kernel came from six source files

Asked: what does the real kernel do, exactly, at the Lean version of the
export (4.34.1, githash 5045d005)?

Downloaded into `vendor/`: `type_checker.cpp`, `inductive.cpp`, `quot.cpp`,
`level.cpp`, `environment.cpp`, `declaration.cpp`, plus `inductive.h`,
`quot.h`, `expr_eq_fn.cpp`, and `instantiate.cpp`. Facts that moved the
design, each checked in the source, not from memory:

- The string rule compares a literal against `String.ofList`, not
  `String.mk`. H7 confirmed in a form nobody guessed.
- The kernel bounds Nat numerals at 128 MB (`LEAN_NAT_MAX_SIZE`), bounds
  `Nat.pow` and `Nat.shiftLeft` by predicted result size, and bounds their
  second argument to 32 bits. The perf `bad` tests target exactly this.
- Beta discharges the whole spine in one `instantiate` call. H4 confirmed
  in source. The measurement of the cost is still open.
- Structural equality ignores binder names AND binder infos
  (`expr_eq_fn<false>`), so the hash must too. H2 confirmed in source.
- Proof irrelevance returns a definitive false when the first term is a
  proof and the types are not defeq. It is three-valued, but not in the
  shape H3 described.
- Theorems must be propositions. Axioms only need a sort.
- The quotient module builds its four declarations itself and checks `Eq`
  first. Exported quot types are decoration.
- A recursor is derived, never read from the input. The kernel re-checks
  its own derived recursors for type preservation (`check_recursors`).
- K-like reduction, structure eta on the major premise, and
  literal-to-constructor conversion all live inside `inductive_reduce_rec`.

## 2026-10-15 — First full local arena run: 152/199, one root blocked 46

Command: `bun run scripts/arena.ts` over the extracted tarball.

- Round 1: **152/199. All 72 bad tests refused.** 47 good tests failed.
- 46 of the 47 shared one root: "exported recursor does not match the
  derived one" on universe-polymorphic types.
- Diffed derived vs exported `PUnit.rec`: the fresh elim level param is
  `u_1` in the export and `u1` in my code. `name::append_after` inserts an
  underscore. One character, 46 tests. H11 (rank by blocked count) holds.
- Round 2 after the fix: **185/199**. The next root: `HAdd.rec` differs by
  an `outParam` wrapper. The kernel strips type annotations
  (`consumeTypeAnnotations`: optParam, autoParam, outParam, semiOutParam)
  when it makes recursor locals. Found by diffing real bytes again.
- Round 3 after that fix: **195/199**. The four left are resource cases:
  two stack overflows, one out-of-memory, one timeout.

## 2026-10-15 — The deep terms are made, not read

Asked: how deep are the terms in the failing perf tests?

- `python3` DAG-depth scan of the inputs: church-numerals max depth **128**,
  app-lam 19,999, discarded-argument-match 205, magma-n36 1,325.
- So church-numerals (reduction depth 14,520 per the arena description)
  builds its depth during reduction. H10 confirmed, with a sharper shape:
  the input is shallow, the reduction is deep.
- Measured stack depth: Bun default **65,483** frames,
  `BUN_JSC_maxPerThreadStackUsage=512MB` **113,405**, Bun Worker **45,247**
  (workers are worse). `ulimit -s` does not move Bun. Bun plus ulimit plus
  the env var segfaults.
- Node 26: `ulimit -s 65520` + `--stack-size=60000` gives **639,753**
  frames, ten times Bun. Decision: `bun check` stays the typechecker and
  `bun test` the test runner; the arena runner executes the same TypeScript
  under Node with the big stack. The source moved to erasable-only syntax
  (no const enum, no parameter properties) so both engines run one code.
- `instantiate` was rewritten as an explicit-stack machine after a measured
  overflow (trace pointed at expr.ts, the recursive walk). First version of
  the rewrite had the child pop order reversed, caught by `bun test`.
- Result: church-numerals passes in 0.14 s, app-lam in 7.2 s under Node.

## 2026-10-15 — The arena numbers for everyone else

Command: `curl results.json` from the arena, then python.

- The hosted suite has 234 tests. The top score is **208/234**, held by
  lean4lean, the official kernel, tenet, nanoda-class checkers.
- My four hard tests also break others: church-numerals fails 7 checkers,
  app-lam 7, discarded-argument-match 4, magma-n36 9.
- magma-n36 pass times spread from 2.2 s (lazylean) to 35 s (con-ron).
  This is a genuinely hard test, good material for the cost chapter.
- Identity-keyed caches were the OOM suspect for discarded-argument-match:
  reduction rebuilds equal terms as fresh objects, so an identity cache
  misses and work repeats. Switched whnf, infer, and defeq caches to
  hash-bucket maps with structural equality, as the kernel's expr_map does.

## 2026-10-15 — One profile, one dead guess, one 2.5x

Command: `node --cpu-prof` on `magma-list-deep-n21`, then a python summary
of self time. Baseline 10.1 s against 0.16–2.5 s for the native structural
checkers.

- Profile: 24.5% in a closure at expr.ts:627, 17.5% garbage collector,
  10.4% exprEq, 9.4% instantiate, ~14% in node constructors.
- **Dead guess:** the hot `rec` was assumed to be the lift walk inside
  instantiate. Added a per-(depth, index) lift cache: 10.1 s → 10.6 s.
  No change. The guess was killed by re-profiling with line numbers:
  the hot `rec` is `instantiateLevelParams`, line 627, called on every
  delta unfold.
- The real kernel caches unfolds per constant instance (`m_unfold` in
  type_checker.cpp). I had skipped that cache. Adding it:
  **10.6 s → 4.2 s** on magma-list-deep-n21. Now within 2x of nanobruijn
  (2.46 s on the arena machine).
- `discarded-argument-match` went from out-of-memory to **1.4 s** when the
  whnf, infer, and defeq caches switched from identity keys to structural
  keys. H1/H2 get a sharper statement: the cache must be structural,
  because reduction rebuilds equal terms as fresh objects.

## Hypotheses carried from the deleted build, each unverified

Each one is a hint, not a fact. Status moves only with a measurement in this
file.

| # | Hypothesis | Status 2026-10-15 | Evidence |
|---|---|---|---|
| H1 | Cache per node: loose bvar range, node count, hash | revised and confirmed | loose range and hash are load-bearing. Node count never needed yet. The sharper fact: caches must key on STRUCTURE, not identity (discarded-argument-match: OOM → 1.4 s) |
| H2 | Hash must ignore binder names and level shape | confirmed for names and infos | expr_eq_fn<false> in the kernel source ignores binder names and infos, so the hash does too. "Level shape" part still unverified |
| H3 | Proof irrelevance must be three-valued | revised | the kernel source returns definitive false when the first term is a proof and the types differ. Three-valued, but not the shape the seed described. No loop observed |
| H4 | Beta must discharge the whole spine in one pass | confirmed in source | whnf_core instantiates m arguments in one call. Cost difference not measured |
| H5 | Never put a constructor in the computed-ops table | held by construction | reduce_nat and nat_lit_to_constructor ported as-is; tutorial iota tests pass. No loop reproduced |
| H6 | A recursor must be verified, or a forgery proves False | confirmed | derive-and-compare refuses 073_BogusRecursor and 136_misnamed_rec_user |
| H7 | String is not a list of characters anymore | confirmed, new form | the kernel's string rule targets `String.ofList`, not `String.mk`. Read in type_checker.cpp at the export's githash |
| H8 | Cheap test before expensive test in defeq | unverified | needs a defeq profile on a large corpus |
| H9 | Hash-consing is slower despite high duplicate rate | untested | structural cache maps gave the sharing benefit without consing |
| H10 | Deep recursion needs a big stack; read exit code, not clock | confirmed, sharper | input terms are shallow (church-numerals: depth 128 in the file, 14,520 under reduction). Bun pins ~8 MB; Node + ulimit + --stack-size gives 639,753 frames |
| H11 | Rank failures by blocked count, not by frequency | confirmed | one underscore in `append_after` blocked 46 of 47 good failures |

## 2026-10-15 — End of day one: 199/199 on the local suite

Command: `bun run scripts/arena.ts --timeout 240 --jobs 6
--out docs/measurements/arena-2026-10-15.json`.

- **199/199. good 127/127, bad 72/72.**
- Slowest: magma-list-deep-n36 at 111 s with a 48 GB Node heap (it aborts
  at 16 GB). Other checkers pass it in 2.2–35 s within 10 GB. Memory per
  node is the open problem, not the algorithm.
- magma-list-pair-n21 at 50 s is the next perf target.
- init-prelude (64,110 lines) checks in 0.3 s.
- The hosted arena holds 234 tests. The extra ones are the big real-world
  corpora (init, std, mathlib), not in the downloadable tarball. The top
  score there is 208/234. Nobody holds 234.

## 2026-10-15 — Strictness work starts from the defect record, not a preset

Asked: which compiler flag, lint rule, or type invariant would have caught
each real bug of this project? Written before any config.

| Bug | What would have caught it |
|---|---|
| `u1` vs `u_1` in `Name.appendAfter` | Nothing static. String logic. Only the arena diff found it |
| Reversed child-pop order in `instantiate` | Nothing static. `bun test` caught it at once |
| Missed unfold cache | Nothing static. Only the profile found it |
| `outParam` not stripped in recursor locals | Nothing static. Semantic port gap, found by diffing real bytes |
| 4 plain `Error` throws in kernel files | A restricted-throw lint rule (new, below) |
| Potential: a non-exhaustive switch on a new ExprKind | `switch-exhaustiveness-check` (new, below) |
| Potential: `==` on bigint/number mix | `eqeqeq` (new, below) |
| Potential: `Bun.*` creeping into src and breaking the Node runner | `no-restricted-globals` (new, below) |

Honest reading: the four REAL bugs of day one were semantic, and no
static rule catches them. The rules below defend against classes that
have not fired yet, and the table says so. Tests and outside diffs remain
the primary net.

Code as data before the change (commands: grep over `src/`):
54 non-null assertions, 51 `as` casts, 0 `any`, throws: 71 KernelError,
19 ParseError, 4 plain Error.

Perf baseline, same machine, before the refactor:
`magma-list-deep-n21` 3.56 s, `init-prelude` 0.278 s
(`node --stack-size=60000` per run.sh).

Decision record: **no Effect library.** The program is nearly pure. The
one benefit, typed errors, comes from a zero-dependency Result union and
an error-code taxonomy. The kernel keeps `throw` internally, as the C++
kernel does. GC was 17.5% of a hot test; an allocating effect wrapper in
the kernel fails the perf gate by construction.

## 2026-10-16 — Strictness landed, and the oracles judged it

Commands: `bun run verify` (check, lint, test, type-coverage, knip,
suppressions), `bun run scripts/arena.ts --timeout 240 --jobs 6`, timed
node runs, two bug replays, one Stryker run.

What changed:
- tsconfig: the `strict` umbrella expanded into every individual flag,
  each with its defect class in a comment, plus `noUnusedLocals`,
  `noUnusedParameters`, `noImplicitReturns`,
  `noPropertyAccessFromIndexSignature`, `isolatedModules`, and friends.
  First catch on arrival: 4 dead imports.
- ESLint flat config, `strictTypeChecked` + `stylisticTypeChecked`,
  type-aware, `--max-warnings 0`. First run: 109 findings, 0 of them a
  soundness bug. Project-invariant layer: `eqeqeq`,
  `switch-exhaustiveness-check`, no `Bun` global in src, `JSON.parse`
  only in the parser, kernel throws `KernelError` only. Non-null
  assertions stay allowed in `src/kernel` (hot-path index access under
  `noUncheckedIndexedAccess`) and are banned in boundary code.
- Typed errors, no Effect: `KernelError` now carries a `code` from a
  17-value union (72 throw sites retyped), `ParseError` maps to code
  `parse`, and `src/result.ts` + `tryStep` in the checker convert throws
  to data at the boundary. `main.ts` decides exit codes from the typed
  kind, not instanceof chains. Moving `KernelError` to
  `src/kernel/error.ts` also removed a latent env↔expr import cycle.
- Ratchets in CI: type-coverage --strict **98.55%** floor (`--at-least
  98.5`), knip clean after pruning one dead re-export, one duplicated
  function (`recMajorInduct` in env.ts), and 15 unused exports.
  Suppression policy: zero in `src/kernel`, same-line reason elsewhere;
  `scripts/check-suppressions.sh` enforces it. Current count: zero
  suppressions anywhere.

What the oracles said:
- Arena after the refactor: **199/199** (good 127/127, bad 72/72).
- Perf, same machine: magma-list-deep-n21 3.56 s → 3.63 s, init-prelude
  0.278 s → 0.286 s. Within noise.
- Bug replay 1 (`u_1` underscore removed): tsc 0 errors, eslint 0
  findings, 22/22 unit tests pass. ONLY the arena oracle refuses
  (exportMismatch on PUnit.rec). No static rule earns this bug.
- Bug replay 2 (instantiate pop order swapped): tsc 0, eslint 2
  incidental findings, **4 unit tests fail**. Tests own this bug.
- StrykerJS on `src/kernel/level.ts` against `tests/level.test.ts`
  alone: mutation score **51.8%** (187 of 361 mutants killed, 10 s).
  Honest reading: the level unit tests kill half the mutants; the
  arena suite is the real net but is too slow to run per mutant.
  Raising this score is future test work, now with a number on it.

One more dead idea for the record: a never-returning `invalid()` helper
was supposed to satisfy the restricted-throw rule in `inferProj`, but
TypeScript does not narrow after a never-call the way it narrows after
`throw`. The throw stays inline with a shared message helper.

A process bug, kept honestly: the bug replays restored files with
`git checkout --` while the day's fixes were still uncommitted, which
silently reverted the lint fixes in `expr.ts` and `name.ts`, and that
state got committed. `bun run verify` caught it on the next run. The
lesson for the method: replay a bug with a reversible stash or patch,
never with checkout against a dirty tree, and run the full verify gate
immediately before the commit, not after.

## 2026-10-16 — The book exists, as a verified correspondence

The brief, after one deepening pass: not a parallel text (code next to
math) but a proved map between them. Chapters cite rules; a registry
(`book/rules.json`, 37 rules) maps each rule to a literal anchor in the
vendored thesis LaTeX, a symbol in the vendored Lean 4 kernel source at
githash 5045d005, and a symbol in `src/`. `scripts/book-gates.ts` fails
CI when any citation breaks, in either direction. Soundness rules carry
forgeries; every `Try it` is a real file, typechecked, executed, and
diffed against the printed output in the chapter.

What was built: 12 chapters (`book/ch01..ch12.md`, cap 250 lines held,
ch05 lands exactly on 250), 12 runnable exercises (`book/tryit/`), 5
forgery pairs (`tests/forgery.test.ts` + `src/kernel/weaken.ts`), 4
fast-check properties (`tests/prop.test.ts`), 7 CI gates, and
`scripts/fetch-vendor-sources.sh` (vendor/ stays uncommitted; CI fetches
the cited files at pinned revisions).

Measurements of the day, each with the command:

- `bun test tests/forgery.test.ts`, first run: **6/10**. The finding
  that forced a design decision: tean refuses the inductive-family
  forgeries TWICE — once by the named rule, once by derive-and-compare
  (`exportMismatch`). With only the named rule off, the net still
  refuses. Decision, recorded in the test and in `book/forgeries/README.md`:
  the weakened runs for WF-IND-POS and WF-IND-UNIV also set
  WF-REC-DERIVE (trust the export), which is the posture the historical
  attacks assumed. Second finding: `bad/bugs/rec-k-lie` is a
  WF-REC-DERIVE forgery, not a K-guard forgery — its `k: true` lie dies
  in the compare. The true K-guard forgery is `100_ruleKbad`
  (`typeMismatch`). The attack-surface map is now explicit: which net
  catches which forgery class.
- `bun run scripts/book-gates.ts`, first run: **4 real failures**. The
  wrap-aware reference scan missed next-chapter titles broken across
  quote-block lines (`"> "` markers) — the gate now strips them; and two
  files cited the flag RED-K-GUARD as if it were a rule id. The gates
  paid for themselves before the first commit that carries them.
- `bun run verify`: green end to end. 36 tests, type-coverage **98.74%**
  (floor 98.5), knip clean, zero suppressions, book gates
  12 chapters / 37 rules / 32 terms.
- `bun run scripts/arena.ts --timeout 240 --jobs 6 --exclude
  magma-list-deep-n36` after the weaken-flag branches went into four
  kernel sites: **198/198** (good 126/126, bad 72/72).
  magma-list-pair-n21 at 43.8 s, app-lam at 8.8 s — within the noise of
  the 2026-10-15 numbers. The flags cost nothing measurable.

Vendored for citations: Carneiro's thesis LaTeX
(github.com/digama0/lean-type-theory, master) next to the six cited
kernel C++ files. The registry's thesis anchors are literal substrings
of the .tex files, so the gate greps them mechanically.

What the book does NOT claim, in print (ch12): reader evidence. The
think-aloud sessions and the posttest against the PLAN.md bar are
uncollected. Chapters 1–7 hold the language rules (no Lean syntax, no
repo pointers) in prose; the gate apparatus lives in HTML comments.

## 2026-10-16 — The real corpora: built, not downloaded

Asked: can we check real-world Lean proofs beyond the 199-test tarball?

- The hosted arena has 8 real-world corpora: init (331.5 MB), std
  (569 MB), con-leche (526 MB), cedar (832 MB), navier-stokes-euler
  (1.5 GB), cslib (2.3 GB), mathlib (5.8 GB), plus init-prelude. They are
  NOT downloadable: `lka.py` caches builds locally only (`cache_key` in
  results.json is a local cache key).
- Built init and std ourselves: elan toolchain v4.34.1 (the exact githash
  this kernel is ported against), lean4export master pinned to that
  toolchain, scaffold projects with `import Init` / `import Std`, exactly
  as `lka.py` does for leanfile tests. Export took 13 s and 20 s.
- Verification against the arena metadata: init 347,555,345 bytes /
  6,487,065 lines; std 596,655,086 bytes / 10,826,639 lines — both match
  the published size and line counts.
- Also built the arena's `official` checker (the C++ kernel behind an
  ndjson reader) on this machine, as the differential oracle.

Engineering the corpora forced:
- Streaming line reader in checkFile: std at 569 MB exceeds V8's maximum
  string length (~512 MiB), so `readFile` into one string cannot work.
- The failure-ranking tool from the original plan (`--keep-going` now
  attributes `unknownConstant` cascades to their roots and ranks roots by
  blocked count).
- A per-declaration trace mode (`TEAN_TRACE_FROM`): a hang must name its
  declaration, and an after-the-fact timer cannot, because a checking
  declaration blocks the event loop.
- A whnfCore churn profiler (`TEAN_DEBUG_CHURN`): counts reductions by
  head constant with sample terms, printable mid-hang.

## 2026-10-16 — init: found two algorithmic bugs, then a full pass

First run on init hung after 20,140 declarations (26 s of progress, then
forever). The tools above named everything:

- **Bug 1: the fvar gate starved the Nat fast path.** The hang was
  `Char.ofOrdinal._proof_3` (a `grind` arithmetic certificate). Churn:
  millions of `Nat.rec`/`Nat.beq._f` steps descending from ~2^32 — the
  kernel evaluating `Nat.beq` by unary recursion, four billion steps. The
  C++ kernel gates `reduce_nat` inside lazy delta on `!has_fvar` for BOTH
  sides; let-bound fvars are syntactically fvars while definitionally
  closed, so the gate starved the literal fast path and `Nat.beq`
  delta-unfolded into its `._f` form. Fix: run reduceNat ungated in the
  lazy-delta loop (sound: it returns null unless both arguments evaluate
  to literals). A deliberate, documented deviation from the C++ code.
  Repro went from non-terminating to 5 s.
- **Bug 2: recursive literal arithmetic overflowed the stack.** Six
  `Int32/Int64/ISize instRxcHasSize_eq` lemmas died at "Maximum call
  stack size exceeded": the mutual recursion reduceNat → whnf → reduceNat
  through deep nested-arithmetic chains. Fix: `natEvalToLit`, an
  explicit-stack evaluator for the arithmetic spine; only non-arithmetic
  boundaries still cost a JS frame.
- **Result: init passes whole.** 59,623 declarations accepted.
  Ours: **22.2 s**. The official C++ kernel, same machine, same file:
  **35.1 s**. (Arena-machine official time: 54.6 s.) We are faster than
  the official kernel on this corpus on this machine.
- Worker stack: a Node worker with `resourceLimits.stackSizeMb: 2000`
  measured **21,842,852 frames**, 34x the macOS main-thread maximum.
  run.sh now uses it (`TEAN_WORKER_STACK_MB`).

## 2026-10-16 — std: 99.99% and an honestly ranked open root

- std under keep-going: **104,050 of 104,056 declarations pass**. The 6
  failures are the same SInt range-lemma family, which passes in init but
  times out in std's context; with the 2 GB worker stack the overflow
  became a >600 s computation, so the root is algorithmic, not depth.
- Total std time 13.5 min vs official 60 s on this machine: ~13x. Churn
  profiling attributes the bulk to SYMBOLIC evaluation inside
  `Std.Tactic.BVDecide` proofs: tens of millions of whnfCore steps
  unfolding `DHashMap.Internal.Raw₀.insert` over free variables. The
  official kernel resolves those comparisons without this unfolding.
  That divergence is the top-ranked open root. The ranking, the churn
  dumps, and the repro prefix are preserved; the hunt continues from
  there, not from scratch.
- Regression gates after both kernel changes: local arena **199/199**,
  magma-list-deep-n21 3.48 s, init-prelude 0.295 s — all within noise.

Method note, kept for the book: every step of this day used the same
loop — heartbeat to find the declaration, churn counter to find the
constant, stack probe to find the call path, then one measured fix. No
fix went in without a number before and after.

## 2026-10-16 — The book reviewed against its own gates, then fixed

Asked: review book/ from the raw sources — citations against the vendored
thesis and kernel, every number against this file, a simulated first read
of chapters 1–7 — then apply the fixes.

- Registry audit, 14 of 37 rules sampled against the vendored LaTeX and
  C++: T-LIT cited `nat_lit_ext`, which is not a symbol (real:
  `infer_lit`); RED-IOTA cited the right symbol in the wrong file (it
  lives in inductive.h); DEFEQ-ETA resolved only via a call site (real:
  `try_eta_expansion_core`); the T-PROJ/RED-PROJ notes said the thesis
  "compiles projections away" — it never mentions projections; and
  WF-DECL-TYPE's "distinct universe parameters" is a kernel premise, not
  the thesis's (which requires containment). All five fixed in rules.json.
- Numbers: 33 of ~40 prose numbers trace to this file. Two were wrong in
  the book: "three ranked fixes to 195" (this file records two), and
  chapter 10 called magma-n21's 10.1 s "the hardest perf test" while the
  48 GB row belongs to n36. Chapter 12 credited the two init-corpus bugs
  to an afternoon with the arena board's checkers; this file says churn
  profiling. All corrected in the chapters.
- A simulated reader of ch1–7 (a model in role — NOT reader evidence; that
  open row stands) logged every stall. Worst: ch6 uses "eliminate into
  Prop" one chapter before elimination exists; systemic: the [R: …] tags
  were never explained anywhere. Fixed with glosses and one sentence in
  ch1 at first use.
- New machinery: book/RULES.md, generated from rules.json by
  scripts/gen-rules-appendix.ts — plain-English name, meaning, statement,
  and pinned links (thesis blob + v1.0 PDF, lean4 blob at 5045d005, src)
  per rule. Every [R: ID] in the chapters now links to its anchor. Gate 8
  fails CI when the appendix is stale or a link target is wrong; gate 2
  now requires exactly one Claim; chapters 9/10/12 claim-tests gained grep
  needles; every References entry now carries a verified URL; CI gained a
  lychee link check (403 accepted: DOI bot walls).
- Checks after: `bun run verify` green end to end, all 12 Try-it outputs
  byte-identical, every external URL verified live (one 403 bot wall at
  dl.acm.org; the DOI resolves).

Meaning: the gates held the machine-checkable spine — zero broken
citations, zero Try-it drift — while five registry legs and three prose
numbers were quietly wrong. That is exactly the gap between "the anchor
resolves as a string" and "the anchor says what the book says it says".
The citation gate now checks one level deeper, and the tags finally face
the reader.

## 2026-10-16 — The other 21 rules, and the substring gate that hid them

Asked: the first audit sampled 14 of 37 rules. What is in the other 21?

Nine more errors, four of them wrong rather than weak:

- **DEFEQ-ARGS cited the wrong function.** It named `is_def_eq_app`, the
  congruence *fallback* reached only after lazy delta fails
  (type_checker.cpp:1230, after :1206). The cheap argument test that runs
  *before* unfolding — which is what the rule id says and what chapter 5's
  prose describes — is `is_def_eq_args`, called at :1039 inside
  `lazy_delta_reduction_step`. Repointed to it; the chapter needed no edit
  once the registry told the truth.
- **DEFEQ-ETA-STRUCT** cited `try_eta_struct`, a call site at :1236; the
  definition is `try_eta_struct_core` at :889. Same shape as `nat_lit_ext`.
- **RED-QUOT** cited `quot_reduce_rec` to type_checker.cpp, which only
  calls it at :395; it is defined in quot.h:39. quot.h was not in
  fetch-vendor-sources.sh at all, so citing it correctly also meant
  vendoring it — added, re-fetched, byte-identical to upstream.
- **WF-NAME-FRESH's note** said the rule is implicit in "the thesis's
  notion of an environment as a function". The thesis never uses the word
  environment: `grep -ril environment vendor/lean-type-theory/` returns
  nothing. What it does say (axioms.tex:98) is that a constant declaration
  introduces "a new name". Its meaning also claimed arena forgeries
  redeclare `Nat.rec`; 135_dup_rec_def contains no `Nat` at all.
- Corrected as misleading: **LVL-LEQ** (the kernel does *not* decide level
  equality by two-way inequality, and `is_geq` has exactly one caller —
  the inductive universe bound), **LVL-NORM** (the thesis has no level
  normalization anywhere), **RED-NAT** (gcd, mod, div and the bitwise ops
  are unbounded; and no local arena test targets the bounds, contrary to
  the note and to this notebook's earlier, looser claim), **WF-THM-PROP**
  (the kernel stores and unfolds theorem values — declaration.h:467 —
  erasure is the compiler's), **WF-IND-SPEC** (the mutual-block checks it
  described live in `check_inductive_types`, not `check_constructors`),
  **WF-QUOT** (the kernel's four are Quot/mk/lift/ind; the thesis's fourth
  is `sound`, which arrives as an ordinary axiom), **DEFEQ-UNIT-LIKE**,
  **WF-DEF-VAL** (an unmeasured "most of the checker's time").
- **My own ch03 gloss was wrong too.** Fixing LVL-LEQ exposed it: the
  sentence I added earlier the same day said the checker decides the
  inequality "with a case-split rule on each variable ... so trying both
  covers all instantiations". `is_geq_core` has no substitution and no
  case split. The chapter now attributes the case split to the published
  theory and says the kernel implements a cheaper descent that refuses
  some true inequalities and accepts no false ones.

The root cause was one line: gate 5 resolved a symbol with
`text.includes(symbol)`. That accepts a substring of a longer identifier,
a bare call site, and a symbol defined in a different file. Tightened to
require a definition-shaped match (line start, optional return type or
qualifier chain containing no `=`, `(` or `;`, a word boundary, then the
symbol and its parameter list). Validated both ways: all 37 corrected
rules pass, and five negative controls fail, including every error shape
found today.

Gate negative tests, run for the first time rather than asserted: each of
the six new or changed checks was given a mutation and had to go red —
stale appendix, registry edited without regenerating, citation linked to
the wrong anchor, citation left unlinked, a second Claim block, and a
claim-test needle absent from its evidence file. All six caught, each with
the right message; baseline restored green afterwards.

Meaning: the first audit's lesson was that a resolving anchor can still be
the wrong anchor. The second one sharpens it: 14 of 37 rules was not
enough to conclude anything about the other 23, and the one mechanical
check standing behind all 111 citation legs was the weakest link in the
chain. Two of today's nine errors were introduced or propagated by the
same session that was fixing the others, which is the argument for the
gate rather than for more care.

## 2026-10-17 — README rewritten; every claim in it re-measured today

Asked: rewrite README.md for a reader who has never heard of this, lead
with the book, and verify every number and command in it rather than
quoting this file.

Re-ran, on this machine, everything the new README asserts:

- `bun check` clean; `bun test` **36 pass, 1255 expect() calls**, 75 ms.
- `bun run book:gates` green: 12 chapters, 37 rules, 32 terms.
- `bun test tests/forgery.test.ts` **10 pass**, 33 ms.
- `bun run book/tryit/ch01.ts` prints `(fun x : Nat => (f x))` / `nodes: 5`.
- `./run.sh vendor/good/init-prelude.ndjson` silent, exit 0, 0.37 s.
- `./run.sh vendor/bad/tutorial/054_indNeg.ndjson` and
  `./run.sh book/forgeries/WF-IND-POS.ndjson` both print the positivity
  refusal and exit **1** (identical files; the forgery is that arena test).
- `bun run scripts/arena.ts` with defaults: **198/199**.
  `magma-list-deep-n36` is recorded `crashed` at 60.5 s because the
  default timeout is 60 s and run.sh sets a 16 GB worker heap.
- `bun run scripts/arena.ts --timeout 240 --jobs 6 --exclude
  magma-list-deep-n36`: **198/198** (good 126/126, bad 72/72).
  app-lam 10.0 s, magma-list-pair-n21 50.3 s, both within noise of
  2026-10-15.
- `TEAN_WORKER_HEAP_MB=48000 ./run.sh
  vendor/good/perf/magma-list-deep-n36.ndjson` under `/usr/bin/time -l`:
  **accepted, 99.39 s real, 17,292,574,720 bytes max RSS** (16.1 GiB,
  quoted as 17.3 GB decimal in the README).

Correction to the 2026-10-15 entry's shorthand. That row said "111 s with
a 48 GB Node heap (it aborts at 16 GB)", which reads as though the test
needs 48 GB. It does not. Resident usage is 17.3 GB; 48 GB is the
*ceiling* that has to be set so the collector does not abort near the
limit. So 199/199 holds, and the condition for it is one env var, not a
96 GB machine. The README states it that way.

Also measured, for positioning rather than correctness: the hosted arena
board now lists **27 checkers** (Rust, Python, Haskell, Java, Fortran,
COBOL, and others). None are in TypeScript or JavaScript. The 14 vendored
Lean kernel C++ files total **6,198 lines**; `src/` totals **5,120**.

Link check: all 18 external URLs in the new README return 200
(`curl -s -o /dev/null -w '%{http_code}' -L`), and the three relative
links resolve. The thesis repository is `digama0/lean-type-theory`;
`lean4-type-theory` 404s, so any future citation must use the former.

Meaning: the README now makes no claim this file cannot back, and the one
headline that would have drawn fire on Zulip ("faster than the official
kernel") carries its scope and its counterweight in the same table.

## Open questions

- ~~What is the arena submission interface?~~ Answered: a PR to
  leanprover/lean-kernel-arena adding `checkers/tean.yaml` that points at a
  public git revision. Exit codes: 0 accept, 1 reject, 2 decline, else bug.
  Draft in `checker.yaml`. The repository must be published first.
- ~~What do `bad/perf` tests expect?~~ Answered: a refusal. They target the
  kernel's own resource bounds (the 128 MB Nat limit), and the ported
  bounds refuse them.
- Why does magma-list-deep-n36 need more than 16 GB here and less than
  10 GB elsewhere? Suspect: bytes per expression node in JS. Measure with
  a heap profile before changing the representation.
- ~~The hosted corpora are not local.~~ Done 2026-10-16: init and std
  built and measured. init passes whole; std has one ranked open root
  (symbolic BVDecide evaluation, plus the SInt lemma family). Next
  corpora by size: con-leche (needs Lean 4.33), cedar, then mathlib.
- Why does the official kernel avoid the symbolic `DHashMap.insert`
  unfolding that costs us 13x on std? Read the C++ lazy-delta path once
  more against a captured defeq pair from the BVDecide churn.
- H8 and the "level shape in the hash" half of H2 still need measurements.
- The book's reader evidence: three to five think-aloud sessions, the
  posttest against the bar in PLAN.md, an independent fact check, and one
  non-programmer reader for chapters 1–3. None collected as of 2026-10-16.

## 2026-10-17 — Independent editorial review, then the restructure it asked for

An outside author reviewed the book at `8acb181`: read all chapters, ran
the suite, fetched the vendored sources, and checked the factual claims
against the Lean 4 kernel at the pinned githash. Their verification came
back clean on the hard claims — `append_after`, `consume_type_annotations`,
`m_unfold`, `LEAN_NAT_MAX_SIZE` all exist at `5045d005` in the roles the
registry assigns them, and LVL-LEQ's "one caller" claim holds. The review
was about the writing, with six named defects. Acted on, all of them:

- **Twelve chapters became fourteen.** The review measured chapter 6 at
  nine new concepts in 1,154 words, the worst point in the book for a
  reader with no type theory. Split: ch06 keeps the contract review
  (telescopes, parameters and indices, positivity, the universe bound,
  large elimination, subsingletons), new **ch07 Structures and
  projections** takes T-PROJ / RED-PROJ / DEFEQ-ETA-STRUCT /
  DEFEQ-UNIT-LIKE, ch08 keeps recursor derivation and iota, new **ch09
  Two more primitives** takes RED-K and the quotient. Old ch08–ch12 shift
  to ch10–ch14.
- **ch05's exercise contradicted ch05's text.** The chapter teaches
  "cheap before expensive"; the exercise ran proof irrelevance — two
  `infer` calls and a recursive `defEq` — ahead of the structural kind
  check, the exact inversion. Rewritten as
  quick → whnf → quick → proof irrelevance → spine congruence, mirroring
  `isDefEqCore` in `src/kernel/tc.ts`. The cheap test is now three-valued
  in the exercise too, which is the part that makes the order work.
  Printed output unchanged, so the gate confirms the rewrite is
  behaviour-preserving.
- **ch01's first term encoded a bound variable as a const**, three lines
  after defining a const as an environment lookup. Now labelled as the
  cheat it is, with the forward pointer to ch02.
- **ch03 called `(p : Prop) -> p` "the definition of falsehood"** and the
  exercise claimed False/And/Or are impredicative encodings. Both wrong
  for this system — they are inductives, as ch06 says. The motivating
  example for `imax` is now `(n : Nat) -> n + 0 = n`, which needs no
  Girard to feel, with the self-referential case kept as the second one.
- **ch14 said "two real kernel bugs found in this project"** — those were
  bugs in *this* checker, not in Lean's. Removed; see the content rule
  below.
- **No divergences document**, despite `reduceNat` running ungated in the
  lazy-delta loop where the C++ kernel gates on `!has_fvar`. Now
  `docs/DIVERGENCES.md`, with the registry able to mark a rule
  `divergence` and a gate that checks the list in both directions: an
  undocumented divergence fails, and a heading for a rule nobody marked
  divergent fails too.

Content rule adopted (also in PLAN.md): **the book describes the checker
as it is and the type theory as it is; the history of how the code got
here lives in this file.** Old ch09 ("The failure ranking": 152/199, the
underscore, the ranked roots) and old ch10's dead-guess narrative were
written as a development diary. Rewritten: ch11 is now about the kernel
*conventions* a derive-and-compare port must match — why `u_1` and not
`u1`, why annotation wrappers must be stripped — as facts about Lean,
and ch12 states the current cost with the init headline the old chapter
never printed (22.2 s against the official kernel's 35.1 s on the same
machine) next to the 48 GB row and the std gap.

Also landed from the review:

- `book/NOTATION.md`, generated from `terms.json` by
  `scripts/gen-notation-card.ts` and gated for freshness like RULES.md.
  `terms.json` grew `symbol`, `say` and `gloss` per term; an entry may
  set `gate: false` (only "structure" so far) when the word is ordinary
  English, and must then carry a `gateNote`. The gate prints the
  exemption count so it cannot hide.
- TypeScript bridges where the reader already knows the idea: defEq is
  structural typing with programs in the shapes (ch05), a recursor is
  `reduce` (ch08), positivity is the rule TypeScript does not have — the
  exercise now writes `type Bad = (x: Bad) => boolean` and the diagonal
  beside the refusal (ch06), universes versus TypeScript's missing
  higher-kinded types (ch03).
- Four ASCII figures where the idea is spatial: index-counting-outward
  and the lift picture (ch02), the constructor telescope (ch06), the
  recursor's three parts (ch08).
- Three real Lean kernel incidents, each verified against the issue
  before citing: PR #14806 (is_def_eq caching made order-dependent by an
  intransitive relation in a union-find) in ch05, PR #14807 and #14843
  (is_prop must require a sort; the stuck-type case walked past the
  proof-irrelevance guard on projections) in ch07, PR #14849
  (`LEAN_NAT_MAX_SIZE`) in ch10. All post-date the pinned githash.
- ch01 now opens on a countable fact rather than an assertion: the
  arena's own repository ships 27 checker definitions, 26 of them
  independent reimplementations, and nothing comparable exists for the
  elaborator.
- The line cap counts PROSE, not file length. Counting a `Try it` block
  against the chapter's budget only pushes exercises smaller, and they
  have their own gate (typecheck, run, byte-compare).
- Gate 8 checks rule-citation links in prose only. A `[R: ID]` tag inside
  an exercise is a source comment, the same convention `src/` uses, and
  gate 6 still requires it to name a real rule.
- Fresh-clone friction, which the reviewer hit: `book:gates` without
  `vendor/` emitted 65 failures. It now prints one line naming the fetch
  script and exits.
- Five new tests (`tests/tc.test.ts`): projection reduction against a
  constructor, a stuck projection typed through the telescope, structure
  eta, `appendAfter` giving `u_1`, and annotation stripping for all four
  wrappers. Those back the two new chapters' claims. 36 tests → 41.

`bun run verify` green: tsc, eslint, 41 tests / 1267 assertions,
type-coverage 98.81%, knip, suppressions, and the book gates at
14 chapters / 37 rules / 39 terms / 1 gate-exempt / 1 documented
divergence.

Not done, and still open: the reader evidence. The review's own closing
note is the same one this file has carried since the book existed — a
book that grades its own readability has not been graded. The review
did suggest a sharper posttest question, now written into PLAN.md: give
a reader the `is_prop`-must-require-a-sort rule, which post-dates the
pinned githash and appears in no chapter, and ask whether a kernel
lacking it accepts a false proof.

## 2026-10-20 — The book now opens on the untyped calculus

Asked (by the user, pointing at Diehl's *Typechecker Zoo*): why does
chapter 1 start without a variable node? Shouldn't the book start from
`x | fun x => e | e e` and build up to Lean 4?

Measured first, before agreeing:

- `book/tryit/ch01.ts` at `802c1ae` encoded the bound `x` of
  `fun x : Nat => f x` as a `const`, with a comment calling it cheating.
- Chapter 1's claim test, `tests/tc.test.ts::identity function type`,
  built the identity function with `BVar` — the node chapter 2
  introduces. Gate 6 did not catch it: it checks words in prose, not
  nodes in code.
- Chapter 1 stated WF-DECL-TYPE ("its own type must be a sort") a chapter
  before `Sort` is defined.

So the complaint was right on the evidence, and the fix chosen keeps the
chapter count (the gate hardcodes 14, and every chapter cross-references
by number):

- **ch01 rewritten as "Three nodes"**: the untyped calculus with named
  variables — free and bound occurrences (a table), closed terms,
  alpha-equivalence, substitution with the capture trap worked
  (`fun y => x` with `y` for `x`), and beta. The exercise is a 3-node
  `Expr`, `freeVars`, capture-avoiding `subst`, and `beta`; "to break
  it" deletes the rename branch and the constant function silently
  becomes the identity. Claim test now
  `tests/tc.test.ts::instantiate replaces bvar 0`.
- **ch02's exercise** dropped the type annotation on `lam` (nothing had
  introduced types yet) and swapped `const` for an `fvar` node, which is
  the thing the prose was already describing. Three printed lines
  changed shape only (`(fun => …)` for `(fun : T => …)`); the prose now
  opens on chapter 1's trap instead of re-defining it.
- **ch03 gained "Three more nodes"**: sort, pi, const, the typed binder,
  then declarations, the environment, WF-DECL-TYPE / WF-DEF-VAL /
  WF-NAME-FRESH, the judgment `Γ ⊢ e : α`, and the `check` signature —
  all of it moved from ch01, now after `Sort` exists.
- `book/terms.json`: `bound variable`, `free variable`,
  `alpha-equivalence`, `substitution`, `beta` now owned by ch01;
  `declaration`, `environment`, `turnstile` by ch03; new entry
  `capture`. NOTATION.md regenerated.
- ch14's two "chapter 1" back-references now point at ch03; README,
  book/README and PLAN.md item 1 updated, with the date.

Numbers, after the change:

- `bun run book:gates` → `all green (14 chapters, 37 rules, 40 terms,
  1 gate-exempt, 1 documented divergence(s))`.
- `bun check` → exit 0. `bun test` → 41 pass, 0 fail, 1267 expect() calls.
- Prose lines (fences stripped): ch01 134, ch02 99, ch03 169; cap 250.
- `bun book/tryit/ch01.ts` prints three lines; the capture case prints
  `(fun y1 => y)`.

Not done: the gate that would have caught the original cheat — fail a
chapter whose `Try it` file or claim test uses an AST node introduced in
a later chapter. Gate 6 still checks prose words only. Open row.

## 2026-10-20 — The missing rung: a simply typed chapter, and a gate that reads code

Asked: reviewed against Diehl's *Typechecker Zoo*, what does the book
lack for a TypeScript reader who has never seen lambda calculus? Method:
not the Zoo's prose but its source (`coc/src/ast.rs`: named variables;
`alpha.rs`: 419 lines of alpha-equivalence, the cost of names in code;
`type-rules` page: 23 rules, no worked example), plus a prerequisite and
worked-example audit of ch01–ch09 by a fresh agent, plus counts over our
own chapters.

Measured, before changing anything:

- `grep -cF '\frac' book/ch*.md` → one inference rule displayed in the
  whole book (T-PI, then ch03.md:124). T-VAR, T-LAM, T-APP existed only
  as six tags in a list (then ch05.md:13–15), never stated.
- No typing derivation worked on a concrete term anywhere before the
  two-function core. "Simply typed" appeared in no chapter.
- First runnable type checker: chapter 5.
- Audit's "assumed, never introduced" column, worst items: "a proof of
  `p` is a term of type `p`" stated nowhere (my own b7fdc2a cut the
  sentence that carried it); `A -> B` used in six chapters, never
  defined; `Vector T (2+3)`, `n + 0 = n`, `Eq a a`/`refl` used before any
  of Nat, `=`, Eq exist; "constructor" changes sense silently at the
  data-types chapter.

Done:

- **New chapter 3, "The arrow."** Simply typed calculus on chapter 2's
  indices: base and arrow types, the judgment and the context as a
  stack, VAR/LAM/APP with the inference bar explained, one derivation
  worked leaf-to-root on `fun f : A -> B => fun x : A => f x`, one
  refusal worked, and a 90-line `infer` the reader runs. Its `typeEq` is
  flagged as the line that becomes half the kernel. Claim test:
  `tests/tc.test.ts::identity function type`.
- Chapters 3–14 renumbered 4–15 by script (file moves; same-line
  `chapter N` and `chNN` references; then a second pass for references
  that wrap across a line, which the first pass could not see — one in
  ch01). Three plural references ("chapters 10 through 12", "chapters
  3, 6", "chapters 5 to 9") were half-shifted by the regex and fixed by
  hand. Lines with URLs were excluded so Pierce's and Peyton Jones's
  chapter numbers stayed theirs. Four pointers were already stale from
  the previous renumber (`book/ch11` for the forgery gate in
  `rules.json`, `forgery.test.ts`, `weaken.ts`, `forgeries/README.md`)
  and now say ch14, the adversary.
- Chapter 4: the judgment paragraph moved to ch03 and replaced by a
  back-reference; the arrow defined as the pi whose body ignores `x`;
  a Curry–Howard paragraph where `Prop` arrives; Nat and `=` marked as
  taken on credit until chapter 7. Chapter 5: `Vector` likewise.
  Chapter 7: `Eq` and `refl` declared in prose at first use; the
  constructor sense-switch named at the switch.
- Registry: `turnstile` to ch03; new `arrow`, `derivation`,
  `Curry–Howard`. 43 terms.
- **Gate 9 added**, `scripts/book-gates.ts`: a `Try it` file may not use
  a grammar node kind before the chapter that introduces it
  (`var/lam/app`:1, `bvar/fvar`:2, `base/arrow`:3, `sort/const/pi`:4,
  `let`:5, `proj`:8, `lit`:11). Checked that it bites: with the
  `802c1ae` version of `book/tryit/ch01.ts` swapped in, the gate fails
  six times (`sort`, `pi`, `const`×4 in chapter 1); with the current
  file it is green.

Numbers after:

- `bun run book:gates` → `all green (15 chapters, 37 rules, 43 terms,
  1 gate-exempt, 1 documented divergence(s))`. `bun check` → 0.
  `bun test` → 41 pass. `bun run lint` → clean.
- Prose lines: ch03 115, ch04 173, ch05 87, ch07 120; cap 250.
- First runnable type checker: chapter 3 (was 5). Inference rules
  displayed: 4 (was 1).

Not done, carried: instances for DEFEQ-BINDING, DEFEQ-ARGS, T-LET and
RED-IOTA, which still appear as tags only; the reader evidence.

## 2026-10-21 — The book as a site: mdBook on GitHub Pages

Asked: can the book render on GitHub Pages without touching the source?
Yes. What was needed, and what was measured:

- `book.toml` at the repo root, `src = "book"`, `build-dir = "site"`
  (mdBook's default output name is `book/`, which is our source
  directory). mdBook 0.5.4 and mdbook-katex 0.10.0 added to
  `devbox.json`; `devbox run site` builds.
- `$$` math: 8 display blocks and 3 inline across ch01–ch05. mdBook's
  own MathJax wants `\\(`; mdbook-katex takes `$`/`$$` and renders at
  build time, so one source renders on github.com and on the site.
  Checked: `grep -c '$$' site/ch03.html` → 0 left raw, 6 KaTeX spans.
- Links that leave `book/`: 10 in chapters, ~50 in the generated rules
  appendix (`../src/kernel/tc.ts` etc.). Kept relative in the source;
  `scripts/mdbook-links.ts` is a 50-line preprocessor that rewrites
  `](../` to the repo's GitHub blob URL at build time only. Build log:
  `55 link(s) rewritten`; `grep -c 'href="../'` on the built pages → 0.
  Two protocol facts cost a build each: mdBook 0.5 calls the item list
  `items` (0.4: `sections`) and sends a separator as the bare string
  `"Separator"`, not an object.
- `book/SUMMARY.md` generated from the chapter H1s by
  `scripts/gen-summary.ts`; gate 11 fails when it is stale, because
  mdBook treats SUMMARY as truth and would build stub pages from a stale
  one (`create-missing = false` so it can never write into `book/`).
  Appendices listed as suffix chapters so the sidebar numbers 1–15 and
  then stops.
- Rendered and looked at in Chrome against a static server: sidebar,
  claim box, the three KaTeX rules side by side, the ASCII derivation
  tree in a code block, the exercise with syntax highlighting, the
  `#t-app` anchors resolving from chapter citations.
- `.github/workflows/pages.yml`: mdBook from its release binary,
  mdbook-katex via `cargo install --locked mdbook-katex@0.10.0` behind
  `Swatinem/rust-cache` because the 0.10.0 release ships no binaries
  (checked: only `0.10.0-alpha-binaries` and `0.9.3-binaries` have
  assets). Deploys with `actions/deploy-pages`.
- Not done by me: enabling Pages on the repository. `gh api -X POST
  repos/agent-wrap/tean/pages -f build_type=workflow` → 404, which is
  GitHub's answer for a token without admin on the repo. Until Settings →
  Pages → Source is set to "GitHub Actions", the deploy job fails and the
  build job still proves the site builds.

## 2026-10-22 — Pages is live, and chapter 1 runs a whole program

- The second `pages` run with `enablement: true` on `configure-pages`
  also failed: "Create Pages site failed. Error: Resource not accessible
  by integration". The workflow token cannot create the site either.
  After the source was set to "GitHub Actions" in the repo settings, run
  39547181814 succeeded; `curl -o /dev/null -w '%{http_code}'
  https://agent-wrap.github.io/tean/` → 200.
- Read chapter 1 as a reader. Two counting slips: "nine nodes is the
  whole grammar" while chapter 2's exercise adds `fvar` as a union
  member (the kernel's `Expr` has ten members, `src/kernel/expr.ts`);
  and "types arrive in chapter 3" inside a list introduced as nodes
  added to the grammar, when chapter 3's arrow is absorbed by chapter 4's
  pi. Both reworded in the arrival paragraph: the free variable is "one
  bookkeeping node the checker needs and the language does not"; the
  arrow is "a first, temporary type".
- Asked by the reader: what else is needed to run such programs? Answer
  added as a section "Running it": redex, normal form, `step`
  (leftmost-outermost) and a `normalize` loop capped at 1000 steps, run
  on `K a b` → `a` and on `(fun x => x x) (fun x => x x)` → "still
  stepping after 1000 steps". Non-termination is now met in chapter 1,
  where chapters 5 and 13 later lean on it. Kept out: strategies as a
  topic, Church numerals, fixed points. Chapter 5's phrase for the
  partial reduction is not used (its term is owned there; the gate
  would have said so) — described as "until the outermost node is
  settled" with the pointer forward.
- `redex` and `normal form` registered in `book/terms.json` at chapter
  1; the card regenerated. Gates: 15 chapters, 37 rules, 45 terms, all
  green. Chapter 1 prose: 176 of 250 lines. tsc, lint, 41 tests green.

## 2026-10-22 — The climb runs end to end: chapters 2 and 4 made runnable, three programs threaded 1 to 6

Asked: at each rung of the lambda cube the book climbs (chapters 1–6),
can the reader feed the exercise a program and watch it answer? Survey
of what each exercise ran before this entry:

| ch | exercise ran | end to end |
|---|---|---|
| 1 | normalize, since this morning | yes |
| 2 | instantiate on three terms, no loop | no |
| 3 | infer, three rules | yes |
| 4 | imax on hard-coded levels; no term typed | no |
| 5 | whnf with a log | yes, for its half |
| 6 | infer + defEq + whnf | yes |

- Chapter 2: `step` and `normalize` ported to indices (beta is
  `instantiate`), no `freeVars`, no `freshName`. Same three programs as
  chapter 1 print the same answers. New section "Running it, without
  the rename". Prose 95 → 110.
- Chapter 4: the exercise is now chapter 3's `infer` over the one
  grammar (bvar, sort, const, pi, lam, app) with T-SORT, T-CONST, T-PI
  with `imax`, LAM returning a pi, APP instantiating the pi body, VAR
  lifting; `typeEq` structural, one case per node. Environment: Nat,
  zero, succ, and `Eq : (A : Type) -> A -> A -> Prop` as
  `pi(Type, pi(#0, pi(#1, Prop)))`, which is the first dependent type
  the reader sees as data. Nine output lines, the old five level
  demonstrations reproduced through the checker (`(n : Nat) -> Eq Nat
  n n : Prop`, with max: `Type`). 59 → 171 lines of exercise. New
  section "The checker, one grammar". Prose 170 → 195.
- The thread: identity, constant function on two arguments, and the
  self-applying term, run in every exercise from chapter 1 to 6.
  Chapters 1 and 2 loop on the third (cap at 1000). Chapter 3 refuses
  it ("A is not a function type"), chapter 4 the same with Nat, chapter
  6 the same ("function expected"). Chapter 5 and chapter 6 both
  compute `K a b` to `a`: chapter 5 by whnf with log `[beta, beta]`,
  chapter 6 as `defEq(K c1 c2, c1) = true` with whnf inside the
  comparison. One sentence in each chapter says what happened to the
  three this time.
- Gate 9 needed no change: every node each exercise uses was already
  permitted at its chapter. Gates all green (15 chapters, 37 rules, 45
  terms), tsc, lint, 41 tests. Prose after: 176, 110, 119, 195, 88, 105.
- A scratch script splices each exercise file and its real output into
  the chapter's two fences; the try-it gate then has nothing to object
  to. Not committed: it is three lines of regex and belongs nowhere.

## 2026-11-21 — The book becomes a course: 13 live chapters, one kernel

Asked: is the book a way to learn how Lean's kernel is built, for a
software engineer who wants to verify software? Reviewed all fifteen
chapters against that, with ix.dev/blaze as the model for structure.

Found:

- The build stopped at chapter 6. Chapters 7–10 each used a separate toy
  model (`ArgType`, field types as strings, a recursor type built by
  string concatenation) and chapter 11 imported `src/`.
- No program was ever proved against a spec. The only proof checked was
  modus ponens.
- Chapters 12, 13 and 15 reported on this repository, not on kernels.

Decided with the user: delete the conventions and benchmark chapters,
keep export-reading and the arena as "many checkers, one proof", carry
one kernel through, add a verified program, short steps with live code.

Done:

- One teaching kernel, `book/tryit/kernel3.ts` (324 lines) over
  `terms.ts` (188): infer, defEq, whnf with beta/delta/iota, inductive
  types with parameters and indices, positivity, the universe bound,
  derived recursors. Two earlier stages, `kernel1.ts` (69) and
  `kernel2.ts` (121).
- It derives `Nat.rec` and `Eq.rec`, decides `2 + 3 == 5`, and accepts
  `double n = n + n` for every n, by induction, with `congr`, `symm`,
  `trans` and `succ_add` all proved inside it. No axioms.
- With `rules.positivity = false` it accepts a proof of `False` in four
  declarations. With `rules.checkArg = false` it accepts `2 = 3`.
- It reads lean4export lines for the nodes it has. The same lines go
  through `src/` in the browser and the two agree, on a good file and a
  tampered one.
- Live sandbox: CodeMirror + sucrase + a Web Worker, 0.72 MB minified.
  The real checker bundles to 73 KB. `scripts/book-sync.ts` writes every
  code block and output in the chapters from the files.
- Command: headless Chrome over the built site, clicking Run on every
  block and then "Show a solution" and Run on every exercise.
  Result: 55 of 55 blocks give the chapter's output or "✓ solved"
  (7, 6, 3, 5, 5, 3, 4, 5, 3, 6, 4, 0, 4 per chapter).
- Gates rewritten for the new shape: 13 chapters, 37 rules, 40 terms.

One bug the browser run found that `bun` could not: the sandbox resolved
`import … from "./x.ts"` but not a bare `import "./x.ts"`, so chapter 9's
first block could not find `nat.ts`.

Open:

- No reader has worked through this version. Whether it teaches is
  unmeasured.
- Closed the same day: the sandbox type checks. The TypeScript
  compiler runs in a worker (4.2 MB, 1.2 MB gzipped, loaded on first
  edit or run), errors are underlined and listed, and a run is never
  blocked. A gate holds every `tryit/` file clean under the same
  checker: 0 problems, 217 ms cold in bun, 87 ms after one edit.
- Exercises carry `TODO` on each line to change; the sandbox tints
  them and a gate requires the marker. The editor is up to 1080px wide
  and wraps long lines.
- Closed the same day: `kernel3.ts` keeps binder names by depth, so a
  refusal raised under a binder in `infer` prints outer variables by
  name. `kernel1.ts` and `kernel2.ts` still print `#n` there; no
  chapter output shows one.
- External links checked by hand: 43 of 44 return 200. The DOI link
  for Dybjer (chapter 8) returns 403 to scripts.

## 2026-12-25 — A full review of the book and both kernels

Asked: is anything in the book, its kernel or `src/` wrong? Read every
chapter and program, compared `src/` with the vendored C++ line by line,
ran the current arena suite, and carried out each "Break it" step.

**`src/`: what was wrong**

- **`opaque` constants unfolded.** The C++ `has_value()` excludes them;
  `declHasValue` did not.
- **`eagerReduce` was missing.** The C++ lifts its free-variable guard on
  literal arithmetic while it checks an argument marked `eagerReduce`.
  On 2026-10-16 I missed that, blamed let-bound variables, and removed
  the guard everywhere. Wrong diagnosis: the removal made
  `Int32.instRxcHasSize_eq` descend from 2^32 one step at a time. Now as
  in the C++, and the divergence is gone from `DIVERGENCES.md`.
- **Literals and native arithmetic went by name.** A file with
  `def Nat : Prop := False` proved False with the numeral 0.
  `src/kernel/primitive.ts` now checks the definitions. The C++ kernel
  does not; see `DIVERGENCES.md`, T-LIT and RED-NAT.
- **The parser accepted** negative and hexadecimal numerals, invalid
  UTF-8 and lone surrogates, and split lines at U+2028. All refused now.
  A format other than 3.1 is declined, exit code 2.
- **Shared terms were walked as trees** in `lift`, `abstract`, equality
  and the inductive checks: exponential on `shared-type-let`.
- `whnfCore` now reads its cache in the cheap modes too, as the C++ does.

**A claim in this file that did not hold**

- 2026-10-16 says `init` passes whole in 22.2 s. It does not reproduce.
  `b3b4165` (the commit that recorded it), `9dc5776`, `eb1b342` and
  `36c5425` all stop making progress after line 2,200,000 and had not
  moved on after 60 s. The declaration is `Int32.instRxcHasSize_eq`, line
  2,264,029. Cut out and run alone on `36c5425` it does not end with the
  2 GB stack, and dies with "Maximum call stack size exceeded" on the main
  thread (`TEAN_WORKER_STACK_MB=0`). I do not know how the October run
  passed. The README no longer quotes its time.
- Its declaration counts were wrong too. `grep -cE
  '^\{"(axiom|def|thm|opaque|quot|inductive)"'` gives 58,170 for `init`
  (not 59,623) and 101,286 for `std` (not 104,056). The checker's own
  count agrees with grep.
- With `eagerReduce`: `./run.sh vendor/init.ndjson` → exit 0.
  `./run.sh vendor/std.ndjson` → exit 0. The six `std` failures were the
  same lemma family, so the "open root" of 2026-10-16 is closed.
- Cost, first 600,000 lines of `init`, `/usr/bin/time -l`: 87.2 G
  instructions before, 82.4 G after, new checks included.
- Whole `init`, `/usr/bin/time -l`: 798 G instructions, 140 s of CPU
  time, 247 s wall. The machine was at load 30 to 57 from other work, so
  this is no measure of speed. `std` right after it, load 45 to 72: 1,389 G
  instructions, 261 s of CPU time, 429 s wall. Clean runs on an idle
  machine are still to do.

**Arena**

- Round 2026-09 (193 files), `bun run scripts/arena.ts --timeout 150
  --exclude magma-list-deep-n36`: 192/192 before the `eagerReduce`
  change. After it 191: `magma-list-pair-n21` hit the 150 s limit while
  other work kept the machine at load 50. Alone it is accepted, 96 s of
  CPU time. `magma-list-deep-n36` is accepted with
  `TEAN_WORKER_HEAP_MB=48000`: 185 s of CPU time, 17.2 GB resident. So
  the round is 193/193: 122 good accepted, 71 bad refused.
- The October suite in `vendor/`: 173/173 without `good/perf`.
- The December suite uses format 3.2 and Lean 4.38's rules. Its bad files
  translated to 3.1, without `perf` and `magma`: every file outside
  `renovation/` is refused, except two whose bad bytes the translation
  itself removed (the originals are refused). 18 of 70 `renovation/`
  files are accepted: they test 4.38 rules this checker does not have.
- CI had failed since 2026-11-22. It fetched the newest suite, and that
  day's had new files. On `good/perf/proj-applied-struct` the checker ran
  out of stack, and 40 s after the last result the runner was shut down
  (exit 143), cause unknown. CI is pinned to round 2026-09, which has
  neither. Open: whether the stack overflow is still there. Only the
  Lean 4.38 version of the file is at hand, and that one is refused
  earlier, over the recursor of `PProd`.

**The book's kernel (`book/tryit/kernel3.ts`)**

- A refused `addInductive` deleted names that earlier declarations had
  added, so they could be declared again. The recursor overwrote an
  existing `X.rec`. `iota` captured variables under a binder. Two binders
  with one name, or one named `C` or `t`, broke the recursor's type.
  Large elimination was too strict: `And.rec` could not build data.
- `tests/book-kernel.test.ts` has one test per hole.

**The text**

- Corrected about forty statements, among them: `n + 0 = n` named as the
  equation that needs a proof (it is `0 + n = n`), "only APP can refuse",
  a structure without the no-recursion condition, `Int` as Lean's
  quotient example, and a crash counted as a failure by the arena.
- New: `left` proved from `And.rec` (chapter 9), a second spec that
  catches the wrong `plus` (chapter 10), axioms and `opaque` (chapter 12).
- A reader's tutoring session on chapters 1 to 4 showed where the text
  was thin. Most wrong answers were about depth in `lift` and
  `instantiate`, so chapter 2 has two traces and an exercise to do by
  hand. Chapter 3 lists the three refusals and says that `infer` does not
  search. Chapter 4 says why there are both `const` and `fvar`, how an
  arrow is stored, and why VAR lifts.
- The same slips would come back later, so chapters 4 to 12 got the same
  care. Printed step by step: whnf on `add2 zero` (6), `defEq` as a walk
  (7), `2 + 2` by iota (9). By hand: VAR's lift (4) and the type of
  `Tree.rec` (9). Side by side: proof, statement, `Prop` (5); a length as
  parameter and as index (8); `defEq` and `Eq` (10). Peirce's law and the
  axioms (12).
- Every chapter ends with a quiz, and from chapter 2 on opens with two
  questions about earlier ones: 72 questions, each option with its reason,
  in `book/quiz/`. The gates check that one option is right and that its
  place does not give it away.
- In headless Chrome, Run on all 65 blocks: each output is the chapter's,
  each exercise starts unsolved, each solution solves it.
