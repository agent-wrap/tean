// A proof, as it leaves Lean: lean4export's NDJSON format, version 3.1.0.
// One JSON object per line. Edit a line and run again.

export const lines: string[] = [
  '{"meta":{"exporter":{"name":"lean4export","version":"3.1.0"},"format":{"version":"3.1.0"},"lean":{"githash":"5045d005","version":"4.34.1"}}}',
  // names: index 0 is the empty name, never written down
  '{"in":1,"str":{"pre":0,"str":"A"}}',
  '{"in":2,"str":{"pre":0,"str":"B"}}',
  '{"in":3,"str":{"pre":0,"str":"mp"}}',
  '{"in":4,"str":{"pre":0,"str":"f"}}',
  '{"in":5,"str":{"pre":0,"str":"x"}}',
  // expressions: a sort points into the table of levels, where index 0 is
  // the level 0, also never written down. So this line is Sort 0, or Prop.
  '{"ie":0,"sort":0}',
  '{"axiom":{"name":1,"levelParams":[],"type":0,"isUnsafe":false}}', // axiom A : Prop
  '{"axiom":{"name":2,"levelParams":[],"type":0,"isUnsafe":false}}', // axiom B : Prop
  '{"ie":1,"const":{"name":1,"us":[]}}', // A
  '{"ie":2,"const":{"name":2,"us":[]}}', // B
  '{"ie":3,"forallE":{"name":5,"type":1,"body":2,"binderInfo":"default"}}', // A -> B
  '{"ie":4,"forallE":{"name":4,"type":3,"body":3,"binderInfo":"default"}}', // (A -> B) -> A -> B
  '{"ie":5,"bvar":0}',
  '{"ie":6,"bvar":1}',
  '{"ie":7,"app":{"fn":6,"arg":5}}', // f x
  '{"ie":8,"lam":{"name":5,"type":1,"body":7,"binderInfo":"default"}}', // fun x : A => f x
  '{"ie":9,"lam":{"name":4,"type":3,"body":8,"binderInfo":"default"}}', // fun f : A -> B => ...
  '{"thm":{"name":3,"levelParams":[],"type":4,"value":9,"all":[3]}}', // theorem mp : (A -> B) -> A -> B
];
