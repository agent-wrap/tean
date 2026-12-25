/**
 * The kernel the reader builds (book/tryit/kernel3.ts), attacked. Each
 * test is a hole that file had until 2026-12-25 (docs/NOTEBOOK.md).
 */
import { beforeAll, describe, expect, spyOn, test } from "bun:test";
import { type Expr, Refusal, Lam, Pi, Prop, Type, app, arrow, c, v } from "../book/tryit/terms.ts";
import { type Inductive, addAxiom, addInductive, defEq, env, infer, whnf } from "../book/tryit/kernel3.ts";
import "../book/tryit/nat.ts";
import { checkExport } from "../book/tryit/export-reader.ts";
import { lines } from "../book/tryit/proof-file.ts";
import { type Expr as Named, freeVars, lam, subst, v as named } from "../book/tryit/ch01.ts";

const Nat = c("Nat");
const data = (name: string, more: Partial<Inductive>): Inductive => ({ name, params: [], indices: [], level: 1, ctors: [], ...more });

/** The refusal's message. A crash is not a refusal, and fails the test. */
function refusal(run: () => unknown): string {
  try {
    run();
  } catch (err) {
    if (err instanceof Refusal) return err.message;
    throw err;
  }
  return "accepted";
}

describe("a refused declaration leaves the environment as it was", () => {
  const cases: [why: string, ind: Inductive, message: string][] = [
    ["a constructor's name is taken", data("Clash", { ctors: [{ name: "zero", fields: [] }] }), "zero is already declared"],
    ["the recursor's name is taken", data("Taken", {}), "Taken.rec is already declared"],
    [
      "the parameters change in a field",
      data("Non", { params: [["A", Type]], ctors: [{ name: "non", fields: [["x", app(c("Non"), Nat)]] }] }),
      "non: field x : Non Nat changes the parameters of Non",
    ],
    [
      "an index mentions the type being declared",
      data("Loop", { level: 2, indices: [["i", Type]], ctors: [{ name: "loop", fields: [], indices: [app(c("Loop"), Nat)] }] }),
      "loop: an index mentions Loop, which is still being declared",
    ],
    [
      "two binders share a name",
      data("Twice", { params: [["n", Type]], ctors: [{ name: "twice", fields: [["n", Nat], ["x", v("n")]] }] }),
      "two binders are called n",
    ],
    [
      "a binder has the motive's name",
      data("Motive", { params: [["C", Type]], ctors: [{ name: "motive", fields: [["x", v("C")]] }] }),
      "the name C is taken by the recursor, call the binder something else",
    ],
  ];
  beforeAll(() => {
    addAxiom("Taken.rec", Prop);
  });
  for (const [why, ind, message] of cases) {
    test(why, () => {
      const before = [...env];
      expect(refusal(() => { addInductive(ind); })).toBe(message);
      expect([...env]).toEqual(before);
    });
  }
});

describe("a proposition builds data only when the data cannot tell proofs apart", () => {
  const prop = (name: string, more: Partial<Inductive>): (() => Expr) => {
    addInductive(data(name, { level: 0, ...more }));
    return () => infer(c(`${name}.rec`, 1));
  };
  test("no constructors: yes", () => {
    expect(refusal(prop("Never", {}))).toBe("accepted");
  });
  test("one constructor holding only proofs: yes", () => {
    const both = { name: "both", fields: [["p", v("P")], ["q", v("Q")]] as [string, Expr][] };
    expect(refusal(prop("Both", { params: [["P", Prop], ["Q", Prop]], ctors: [both] }))).toBe("accepted");
  });
  test("one constructor holding data that its type shows: yes", () => {
    expect(refusal(prop("Is", { indices: [["i", Nat]], ctors: [{ name: "is", fields: [["n", Nat]], indices: [v("n")] }] }))).toBe("accepted");
  });
  test("one constructor hiding data: no", () => {
    expect(refusal(prop("Some", { ctors: [{ name: "some", fields: [["n", Nat]] }] }))).toStartWith("Some.rec may only build proofs");
  });
  test("two constructors: no", () => {
    expect(refusal(prop("Two", { ctors: [{ name: "one", fields: [] }, { name: "two", fields: [] }] }))).toStartWith("Two.rec may only build proofs");
  });
});

test("iota lifts what it puts under a binder", () => {
  // wrap's recursive field has type W (fun k => n): the index is a function
  // that mentions the field n, so iota substitutes under a binder.
  const constant = (n: Expr): Expr => Lam("k", Nat, n);
  const W = (f: Expr): Expr => app(c("W"), f);
  const NN = arrow(Nat, Nat);
  addInductive(data("W", {
    indices: [["f", NN]],
    ctors: [
      { name: "leaf", fields: [["g", NN]], indices: [v("g")] },
      { name: "wrap", fields: [["n", Nat], ["sub", W(constant(v("n")))]], indices: [constant(v("n"))] },
    ],
  }));
  const call = app(
    c("W.rec", 1),
    Lam("f", NN, Lam("w", W(v("f")), Nat)),
    Lam("g", NN, app(v("g"), c("zero"))),
    Lam("n", Nat, Lam("sub", W(constant(v("n"))), Lam("ih", Nat, v("ih")))),
    constant(v("z")),
    app(c("wrap"), v("z"), v("s")),
  );
  const close = (body: Expr): Expr => Lam("z", Nat, Lam("s", W(constant(v("z"))), body));
  const whole = infer(close(call));
  expect(defEq(whole, infer(close(whnf(call))))).toBe(true);
  expect(defEq(whole, Pi("z", Nat, Pi("s", W(constant(v("z"))), Nat)))).toBe(true);
});

test("an edited proof file is reported line by line, never a crash", () => {
  const log = spyOn(console, "log").mockImplementation(() => undefined);
  try {
    const edited = lines.map((l) => l.replace('"arg":5', '"arg":55'));
    expect(checkExport([...edited, "{oops", '{"inductive":{}}'])).toEqual(["A", "B"]);
    const printed = log.mock.calls.map((args) => String(args[0]));
    expect(printed.some((l) => l.includes("skipped, expression 55 was never declared"))).toBe(true);
    expect(printed.some((l) => l.includes("theorem mp") && l.includes("refused"))).toBe(true);
  } finally {
    log.mockRestore();
  }
});

test("chapter 1's rename never picks a name that is in use", () => {
  // (fun y => x y1)[y/x]: y must be renamed, and y1 is already taken.
  const body: Named = { kind: "app", fn: named("x"), arg: named("y1") };
  expect([...freeVars(subst(lam("y", body), "x", named("y")))].sort()).toEqual(["y", "y1"]);
});
