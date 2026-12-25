import { type Expr, v, c, app, Type, Pi, arrow, show } from "./terms.ts";
import { infer, defEq, addInductive } from "./kernel3.ts";

// A tree is a leaf, or a node with two trees in it.
const Tree = c("Tree");
addInductive({ name: "Tree", params: [], indices: [], level: 1, ctors: [{ name: "leaf", fields: [] }, { name: "node", fields: [["l", Tree], ["r", Tree]] }] });

// Write the type of Tree.rec before the kernel shows you its own.
const C = (t: Expr): Expr => app(v("C"), t);
const [l, r] = [v("l"), v("r")];
const leafCase = C(c("leaf"));
const nodeCase = Pi("l", Tree, Pi("r", Tree, arrow(C(l), C(app(c("node"), l, r))))); // TODO: one result per smaller tree
const yours = Pi("C", arrow(Tree, Type), arrow(leafCase, arrow(nodeCase, Pi("t", Tree, C(v("t"))))));

console.log(`yours: ${show(yours)}`);
console.log(defEq(yours, infer(c("Tree.rec", 1))) ? "✓ the kernel derived the same type" : "✗ the kernel derived a different type");
