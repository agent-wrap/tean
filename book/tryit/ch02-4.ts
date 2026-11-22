import { bvar, fvar, lam, app, normalize } from "./ch02.ts";

const id = lam(bvar(0)); //                    fun x => x
const k = lam(lam(bvar(1))); //                fun x => fun y => x
const w = lam(app(bvar(0), bvar(0))); //       fun x => x x

console.log(normalize(app(id, fvar("a"))));
console.log(normalize(app(k, fvar("a"), fvar("b"))));
console.log(normalize(app(w, w)));
