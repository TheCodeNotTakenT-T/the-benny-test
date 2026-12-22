import { KINDS, kindOf, recipeFor } from '../engine/src/generate.ts';
import { LIBRARY } from '../engine/src/library.ts';
import { EXAMPLES } from '../engine/src/examples.ts';
import { parse } from '../engine/src/parse.ts';
import { documented } from '../engine/src/infer.ts';
import { clash, SCENE_KINDS } from '../engine/src/sense.ts';
import { prompt } from '../engine/src/problem.ts';
console.log('kinds without a scene:', KINDS.filter((k) => !SCENE_KINDS.includes(k)).join(', ') || 'none');
let none = 0;
for (const r of LIBRARY) {
  const p = parse(EXAMPLES[r.id]!.shows)!;
  const c = clash(documented(r), [recipeFor(p) ?? kindOf(p)]);
  if (!c) { none++; console.log(`\n${r.id}: NOTHING (${recipeFor(p)})`); continue; }
  console.log(`\n${r.id}  [${prompt(c.scene.problem)}]\n  ${c.scene.ask}\n  Rule says ${c.says.text}. ${c.why}`);
}
console.log('\nwithout a scene:', none, 'of', LIBRARY.length);
