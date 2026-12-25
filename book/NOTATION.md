# The notation card

<!-- Generated from terms.json by scripts/gen-notation-card.ts. -->
<!-- Do not edit by hand: the book gates compare this file against a -->
<!-- fresh generation and fail CI on any difference. -->

One page to keep open while reading. Every symbol and every piece of
jargon the book uses, how to say it out loud, what it means, and the
chapter that explains it. Nothing here is a prerequisite: each entry is
explained properly where it first appears.

## Symbols

| Notation | Say it | What it means | Ch. |
|---|---|---|---|
| e[a/x] | e with a for x | Replace every free occurrence of x in e by a, capturing nothing: by renaming binders with names, by renumbering with indices. | [1](ch01.md) |
| #0, #1, #2 | bee-var zero, bee-var one | A variable written as the number of binders between it and the binder it belongs to. #0 is the nearest. | [2](ch02.md) |
| Γ ⊢ e : α | in context gamma, e has type alpha | The judgment the whole book computes. Γ (gamma) lists the types of the binders around e, nearest first; ⊢ is called a turnstile. | [3](ch03.md) |
| T -> U | T to U | The type of a function that takes a T and returns a U. From chapter 4 on, the pi type whose result does not mention the argument. | [3](ch03.md) |
| Sort 0, Sort 1, … | sort zero, sort one | Sort 0 is Prop (propositions), Sort 1 is Type (data types), and Sort n has type Sort (n+1). | [4](ch04.md) |
| imax(l₁, l₂) | eye-max of ell-one and ell-two | The level of a function type. It is 0 when the result is a proposition, however large the input. | [4](ch04.md) |
| a == b | a is definitionally equal to b | Equal up to computation. This is structural typing with programs inside the shapes, so deciding it means running them. | [7](ch07.md) |
| C | the motive | What the recursor is proving or building, as a family over the type and its indices. | [9](ch09.md) |
| s.i | s dot i | Field i of a structure value. Reduces only when the value is a constructor application. | [12](ch12.md) |
| Quot r | quote r | The type where r-related elements are identified. `Quot` and three more constants built into the kernel, one computation rule, and an axiom. | [12](ch12.md) |

## Words

| Term | Say it | What it means | Ch. |
|---|---|---|---|
| **kernel** | kernel | The small component that checks proofs. The only part of a proof assistant that has to be correct. | [1](ch01.md) |
| **bound variable** | bound variable | A variable occurrence that belongs to an enclosing binder. From chapter 2 on, written as an index, never as a name. | [1](ch01.md) |
| **free variable** | free variable | A variable occurrence bound by nothing in the term. From chapter 2 on it is the only kind of variable that still has a name. | [1](ch01.md) |
| **alpha-equivalence** | alpha-equivalence | Sameness up to renaming bound variables. With indices instead of names it costs nothing: equal terms are equal trees. | [1](ch01.md) |
| **capture** | capture | A substituted term walks under a binder that uses one of its free names, and that name changes owner. The term changes meaning and nothing crashes. | [1](ch01.md) |
| **redex** | redex | A reducible expression: a call whose function is a lambda, the one place beta can fire. | [1](ch01.md) |
| **normal form** | normal form | A term with no redex anywhere in it. Running a program means stepping until it reaches one; some never do. | [1](ch01.md) |
| **beta** | beta | Apply a function: substitute the argument into the body. | [1](ch01.md) |
| **environment** | environment | The map from names to already-checked declarations. It only ever grows, and a name may enter it once. | [4](ch04.md) |
| **declaration** | declaration | What the kernel is handed: a name, a stated type, and — for a definition — a value. | [4](ch04.md) |
| **Curry–Howard** | curry howard | Propositions are types and proofs are terms, so a proof checker is a type checker. | [5](ch05.md) |
| **weak head normal form** | weak head normal form | Reduce at the head until the head is a binder, a sort, or stuck — and stop. Never under a binder, never an argument. | [6](ch06.md) |
| **whnf** | double-you-h-n-f | The usual abbreviation for weak head normal form, and the name of the function that computes it. | [6](ch06.md) |
| **delta** | delta | Unfold a constant that has a definition, substituting the use site's universe levels into its value. | [6](ch06.md) |
| **definitional equality** | definitional equality | The relation above, as a noun. Decided by the kernel alone, with no proof. Sound but incomplete: some true equalities need a proof. | [7](ch07.md) |
| **proof irrelevance** | proof irrelevance | Any two proofs of one proposition are definitionally equal. A proof matters only by existing. | [7](ch07.md) |
| **eta** | eta | A function equals its own one-step wrapper: f == fun x => f x. Chapter 12 lists the version for records. | [7](ch07.md) |
| **inductive type** | inductive type | A data type declared by the input file: a name, some constructors, their types. The kernel reviews it before accepting. | [8](ch08.md) |
| **telescope** | telescope | A chain of binders where each type may mention the variables before it. A constructor's type is one. | [8](ch08.md) |
| **parameter** | parameter | An argument of the declared type that is fixed across every constructor, such as a list's element type. | [8](ch08.md) |
| **positivity** | strict positivity | The type being declared may appear as what a constructor's field finally returns, never as something the field takes as input. | [8](ch08.md) |
| **recursor** | recursor | The constant the kernel derives for a data type: `reduce` for that type, and its induction principle. | [9](ch09.md) |
| **minor premise** | minor premise | One per constructor: the case for that constructor, given its fields and the results for its recursive fields. | [9](ch09.md) |
| **major premise** | major premise | The value being taken apart. The last argument of the recursor. | [9](ch09.md) |
| **large elimination** | large elimination | Taking a proof apart to build data. Allowed only when the data could not reveal which proof it came from. | [9](ch09.md) |
| **iota** | iota | The recursor's computation rule: applied to a constructor, select that constructor's minor premise and recurse. | [9](ch09.md) |
| **zeta** | zeta | Inline a let-bound name. A let is shared text, not an abstraction barrier. | [12](ch12.md) |
| **structure** | structure | A data type with exactly one constructor, no indices and no recursive field. Gets field access and one extra definitional equality. | [12](ch12.md) |
| **K-like** | K-like reduction | Fire iota on any proof of a one-constructor proposition such as Eq a a, without inspecting it. Guarded by a type check. | [12](ch12.md) |
| **NDJSON** | en-dee JSON | Newline-delimited JSON: the export format, one object per line, with growing tables of names, levels and expressions. | [13](ch13.md) |
| **lean4export** | lean-four-export | The tool that writes a checked Lean library out in that format, including the githash of the Lean that checked it. Part of Lean itself since version 4.35. | [13](ch13.md) |

## Two conventions worth stating once

**The inference bar.** A rule written as a fraction —
premises above a horizontal line, conclusion below — reads "if
everything above the line holds, then the thing below it holds".
Chapter 3 is the first to use one.

**Rule names.** Names such as T-APP come from
[the rules appendix](RULES.md), where every rule of the full kernel is
given in plain English with links to the published theory, the Lean 4
kernel source, and this checker. The chapters do not need it.
