import { attempt } from "./terms.ts";
import { addTheorem } from "./kernel3.ts";
import { num } from "./nat.ts";
import { add } from "./add.ts";
import { Eq, refl } from "./eq.ts";

// refl 5 : Eq 5 5. The statement says Eq (2 + 3) 5.
attempt("2 + 3 = 5", () => addTheorem("two_plus_three", Eq(add(num(2), num(3)), num(5)), refl(num(5))));
attempt("2 + 3 = 6", () => addTheorem("wrong", Eq(add(num(2), num(3)), num(6)), refl(num(5))));
attempt("2 + 3 = 6, harder", () => addTheorem("wrong2", Eq(add(num(2), num(3)), num(6)), refl(num(6))));
