/**
 * The made-up class on the front page, sitting the sample quiz as written and
 * as fixed. Worked out ahead of time so the page opens quickly; web/test checks
 * that this file still says what the tool says.
 *
 *   npx tsx research/class.ts
 */
import { writeFileSync } from 'node:fs';
import { compareClass } from '../web/src/classroom.ts';

const out = compareClass();
writeFileSync(new URL('out/class.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
for (const [quiz, r] of Object.entries(out)) console.log(quiz, r.groups.map((g) => `${g.idea}: ${g.names.join(', ')}`), 'quiet:', r.quiet.length, 'of whom unseen:', r.quiet.filter((q) => q.unseen).length);
