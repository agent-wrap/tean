# Files the checker once got wrong

Each of these comes from the Lean Kernel Arena
(<https://arena.lean-lang.org/>, Apache-2.0, suite of 2026-12-24). The
arena writes them in export format 3.2 for Lean 4.38; here the header and
the inductive records are rewritten as format 3.1, which is what this
checker reads. The declarations are untouched.

`tests/holes.test.ts` says what each one must do. `shared-type-let` is a
valid file that a checker without memory for shared subterms never
finishes; all the others must be refused.
