import { type Expr, v, c, app, Type, attempt } from "./terms.ts";
import { infer, addInductive } from "./kernel3.ts";
import { Nat, zero } from "./nat.ts";

// The same list, with its length moved from the indices to the parameters.
const declare2 = (name: string, tailLength: Expr): void =>
  addInductive({
    name,
    params: [["A", Type], ["n", Nat]],
    indices: [],
    level: 1,
    ctors: [
      { name: `${name}_nil`, fields: [] },
      { name: `${name}_cons`, fields: [["head", v("A")], ["tail", app(c(name), v("A"), tailLength)]] },
    ],
  });

attempt("Vec2", () => declare2("Vec2", v("n")));
attempt("Vec2_nil", () => infer(c("Vec2_nil")));
attempt("Vec2_cons", () => infer(c("Vec2_cons")));
// Let the tail have another length than the list it is in.
attempt("Vec3", () => declare2("Vec3", zero));
