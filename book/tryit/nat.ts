// Natural numbers, declared (chapter 8).

import { type Expr, c, app, display } from "./terms.ts";
import { addInductive } from "./kernel3.ts";

export const Nat = c("Nat");
export const zero = c("zero");
export const succ = (n: Expr): Expr => app(c("succ"), n);
// num(3) is succ (succ (succ zero)), and from here on it prints as 3.
export const num = (n: number): Expr => (n === 0 ? zero : succ(num(n - 1)));
display.numerals = true;

addInductive({
  name: "Nat",
  params: [],
  indices: [],
  level: 1, // Nat : Type
  ctors: [
    { name: "zero", fields: [] },
    { name: "succ", fields: [["n", Nat]] },
  ],
});

// Nat.rec, applied. `level` is where the motive lands: 1 to compute a
// value, 0 to prove a proposition.
export const natRec = (level: number, motive: Expr, onZero: Expr, onSucc: Expr, major: Expr): Expr =>
  app(c("Nat.rec", level), motive, onZero, onSucc, major);
