// Chapter 3 — The arrow. Three rules type three nodes.

export type Type =
  | { kind: "base"; name: string } // A, B: a type we do not look inside
  | { kind: "arrow"; from: Type; to: Type }; // T -> U

export type Expr =
  | { kind: "bvar"; idx: number } // #0 is the nearest binder (chapter 2)
  | { kind: "lam"; type: Type; body: Expr } // fun : T => body
  | { kind: "app"; fn: Expr; arg: Expr };

export const base = (name: string): Type => ({ kind: "base", name });
export const arrow = (from: Type, to: Type): Type => ({ kind: "arrow", from, to });
export const bvar = (idx: number): Expr => ({ kind: "bvar", idx });
export const lam = (type: Type, body: Expr): Expr => ({ kind: "lam", type, body });
export const app = (fn: Expr, ...args: Expr[]): Expr => args.reduce<Expr>((f, arg) => ({ kind: "app", fn: f, arg }), fn);

export function showT(t: Type, nested = false): string {
  if (t.kind === "base") return t.name;
  const s = `${showT(t.from, true)} -> ${showT(t.to)}`;
  return nested ? `(${s})` : s;
}

// Two types are equal when they have the same shape.
export function typeEq(a: Type, b: Type): boolean {
  if (a.kind === "base" && b.kind === "base") return a.name === b.name;
  if (a.kind === "arrow" && b.kind === "arrow") return typeEq(a.from, b.from) && typeEq(a.to, b.to);
  return false;
}

export type Verdict = { ok: true; type: Type } | { ok: false; reason: string };

// ctx[0] is the type of #0, ctx[1] the type of #1, and so on.
export function infer(ctx: Type[], e: Expr): Verdict {
  switch (e.kind) {
    case "bvar": {
      const t = ctx[e.idx]; // VAR: look the index up
      return t === undefined ? { ok: false, reason: `#${e.idx} is not in scope` } : { ok: true, type: t };
    }
    case "lam": {
      const body = infer([e.type, ...ctx], e.body); // LAM: push the argument's type
      return body.ok ? { ok: true, type: arrow(e.type, body.type) } : body;
    }
    case "app": {
      const f = infer(ctx, e.fn); // APP: type both halves, then compare
      if (!f.ok) return f;
      if (f.type.kind !== "arrow") return { ok: false, reason: `${showT(f.type)} is not a function type` };
      const a = infer(ctx, e.arg);
      if (!a.ok) return a;
      if (!typeEq(f.type.from, a.type)) {
        return { ok: false, reason: `argument has type ${showT(a.type)}, function wants ${showT(f.type.from)}` };
      }
      return { ok: true, type: f.type.to };
    }
  }
}

export function check(label: string, e: Expr, ctx: Type[] = []): string {
  const r = infer(ctx, e);
  const line = `${label.padEnd(30)} : ${r.ok ? showT(r.type) : `refused: ${r.reason}`}`;
  console.log(line);
  return r.ok ? showT(r.type) : "refused";
}
