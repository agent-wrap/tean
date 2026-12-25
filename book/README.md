# How to build a Lean proof checker if you already are familiar with TypeScript

When software is formally verified, something checked the proof. In
Lean that something is the kernel: a small pure function that takes a
proof and answers yes or no. This book builds one in TypeScript, a
piece at a time, the way Lean's is built.

If you can write a discriminated union and a `switch` over its `kind`,
you can follow it. No logic or type theory is assumed.

**Everything runs in your browser.** Each code block on this site is
an editor with a Run button. The chapters ask you to predict an
output before you run it, to break the checker and watch what gets
through, and to fill in small gaps. Nothing is sent anywhere, and
there is nothing to install.

| | you build | chapters |
|---|---|---|
| **Terms** | a three-node language and its interpreter | [1](ch01.md), [2](ch02.md) |
| **Types** | a type checker, then one where types can mention values, then one that reads proofs | [3](ch03.md), [4](ch04.md), [5](ch05.md) |
| **The kernel** | an interpreter inside the checker, and equality up to computation | [6](ch06.md), [7](ch07.md) |
| **Data** | data types, recursion, and a proved-correct program | [8](ch08.md), [9](ch09.md), [10](ch10.md) |
| **Trust** | forged proofs, what Lean's kernel adds, and several checkers on one proof | [11](ch11.md), [12](ch12.md), [13](ch13.md) |

The chapters are short. By chapter 10 your kernel, about 550 lines,
accepts a proof that a function meets its spec for every input.

Start with [Chapter 1](ch01.md).
