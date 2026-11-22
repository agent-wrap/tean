import { v, show } from "./terms.ts";
import { whnf, defEq } from "./kernel3.ts";
import { zero, num } from "./nat.ts";
import { add } from "./add.ts";

// One call to whnf: the head is settled, the rest is left alone.
console.log(show(whnf(add(num(2), num(1)))));

console.log(`2 + 3 == 5 : ${defEq(add(num(2), num(3)), num(5))}`);
console.log(`2 + 3 == 6 : ${defEq(add(num(2), num(3)), num(6))}`);

// A variable is not a constructor, so the recursor cannot choose a case.
console.log(show(whnf(add(zero, v("n")))));
