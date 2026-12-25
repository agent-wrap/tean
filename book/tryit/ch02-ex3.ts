import { type Expr, bvar, fvar, lam, app, show, instantiate } from "./ch02.ts";

// The reverse of instantiate: turn the free variable `name` into #0,
// ready for a binder to be wrapped around the result. Under `depth`
// binders of the term itself, #0 of the new binder is written #depth.
// An index that already points past those binders now has one more
// binder to cross, so it goes up by one.
function abstract(e: Expr, name: string, depth = 0): Expr {
  switch (e.kind) {
    case "bvar":
      return e.idx >= depth ? bvar(e.idx + 1) : e;
    case "fvar":
      return e; // TODO: the variable being abstracted becomes an index
    case "app":
      return app(abstract(e.fn, name, depth), abstract(e.arg, name, depth));
    case "lam":
      return lam(abstract(e.body, name, depth)); // TODO: one binder deeper
  }
}

// fun x => fun y => x y, written with a name and then abstracted.
const named = lam(app(fvar("x"), bvar(0)));
const closed = lam(abstract(named, "x"));
console.log(`${show(closed) === "(fun => (fun => (#1 #0)))" ? "✓" : "✗"} ${show(closed)}`);

// Round trip: abstract a name, instantiate it back, same term.
const back = instantiate(abstract(named, "x"), fvar("x"));
console.log(`${show(back) === show(named) ? "✓" : "✗"} round trip: ${show(back)}`);
