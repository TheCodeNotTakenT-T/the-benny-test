/** The Benny Test engine. No dependencies, no network, no randomness without a seed. */
export * as Q from './rational.ts';
export { type Lit, parseLit, show } from './literal.ts';
export { type Answer, type Problem, prompt, same, solve } from './problem.ts';
export { type Line, parse, parseQuiz } from './parse.ts';
export { type Rule, type Topic, TOPICS, run } from './rules/types.ts';
export { LIBRARY, rule } from './library.ts';
export { EXAMPLES } from './examples.ts';
export { SOURCES, type SourceId } from './sources.ts';
export { type Audit, type Cell, type Row, audit, coverage, nameable, passing } from './audit.ts';
export { type Edit, type Goal, type Repair, repair } from './repair.ts';
export { type Wrote, readAnswer } from './answer.ts';
export { type Evidence, type Found, familyOf, synthesise } from './synth.ts';
export { type Diagnosis, type Finding, type Response, type Theory, type Weighed, askedOf, diagnose, documented, leads, relatives } from './infer.ts';
export { type Prediction, type Probe, ask, nextQuestion, predict, testOf } from './probe.ts';
export { type Clash, type Scene, clash } from './sense.ts';
export { KINDS, kindOf, pool, recipeFor, rng } from './generate.ts';
