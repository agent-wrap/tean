# Divergences from the C++ kernel

The book's spine is a verified correspondence: every rule in
[`book/rules.json`](../book/rules.json) names the symbol in the Lean 4
kernel (githash `5045d005`) that implements it, and CI fails when a
citation does not resolve. A correspondence is only worth something if
the places it does **not** hold are written down too.

This file is that list. A rule carrying a `divergence` entry in the
registry must appear here, and the book gates enforce it in both
directions: a divergence that is not documented fails the build, and a
heading here that names no registered rule fails it as well.

A divergence is a *deliberate* difference in behaviour, chosen and
measured. It is not a bug, not an abbreviation, and not an engineering
decision that leaves semantics alone. Streaming the input file instead
of reading it whole, running on a worker thread with a larger stack,
caching unfolds in a different data structure — none of those are
divergences, because no input changes its verdict.

---

## T-LIT — a literal needs Lean's own `Nat` or `String`

**What the C++ kernel does.** It gives every numeral the type `Nat` and
every string literal the type `String`, by name. It never asks what the
constant with that name is.

**What this checker does.** It accepts a numeral only when `Nat` is
`inductive Nat : Type | zero : Nat | succ : Nat → Nat`, and a string
literal only when the term that literal stands for,
`String.ofList (List.cons (Char.ofNat 97) List.nil)`, checks at type
`String` ([`src/kernel/primitive.ts`](../src/kernel/primitive.ts)).

**Why.** Lean ships its prelude, so inside Lean the assumption holds. A
checker reads a file somebody else wrote. The file
`def Nat : Prop := False` followed by `theorem boom : False := 0` is
three lines, and until 2026-12-25 this checker accepted it.

**Direction of risk.** Refuses more. Every file exported from Lean
declares the real types and is unaffected: `init` and the local arena
suite give the same verdicts with and without the check.

---

## RED-NAT — an operation is native only if the file defines it as Lean does

**What the C++ kernel does.** It evaluates `Nat.add 2 3` with big
integers because the constant is called `Nat.add`.

**What this checker does.** When a file defines `Nat.add`, the checker
tests the definition against the equations of addition, with variables
for the arguments: `x + 0 = x` and `x + succ y = succ (x + y)`. The same
is done for `sub`, `mul`, `pow`, `beq`, `ble`, `shiftLeft` and
`shiftRight`, and for `land`, `lor` and `xor` through the truth table
they hand to `Nat.bitwise`. No short list of equations captures `div`,
`mod`, `gcd` and `bitwise`, so those must have the SHA-256 digest of Lean
4.34.1's definition, taken over the definition and everything it
mentions.

**Why.** A file whose `Nat.add` always returns 0 can prove
`Nat.add 2 2 = 0` by unfolding, and `Nat.add 2 2 = 4` by native
evaluation. Together they give False. The arena has a test group for
this, `bad-prelude/`; the official checker declines it.

(Until 2026-12-25 this section listed a second difference: this checker
tried native arithmetic on every comparison, where the C++ kernel first
asks for terms without free variables. That was a workaround. The C++
kernel lifts its own restriction for an argument marked `eagerReduce`,
which this checker had not implemented. It does now, and the workaround
is gone.)

**Direction of risk.** An operation that fails its test is not refused.
It unfolds like any definition, which is slower and gives the answer the
file itself defines. The cost falls on exports from a Lean version whose
`div`, `mod`, `gcd` or `bitwise` differs from 4.34.1:
`scripts/primitive-digests.ts` prints the digests to add. The equations
follow lean4lean's `Primitive.lean`.

---

## What is not a divergence: the Lean version

This checker follows Lean 4.34.1. Lean 4.38, a release candidate on
2026-12-25, changes the rules: inductive types carry flags that decide
projections, eta and elimination, quotients of propositions are no
longer propositions, theorems no longer unfold, and level equality is
complete ([lean4#14977](https://github.com/leanprover/lean4/issues/14977)).
Its exports use format 3.2. This checker declines them (exit code 2)
instead of judging them by the old rules.

---

## Prior art

[lean4lean](https://github.com/digama0/lean4lean), the Lean-in-Lean
reimplementation, ships a `divergences.md` listing its own deliberate
departures with the reasoning for each. Its first entry is
the check on primitive definitions described above.
