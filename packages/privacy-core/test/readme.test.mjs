import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { owed, expected } = JSON.parse(read('../fixtures/round-240.json'));
/** Rows of the README's private example, as plain cells. */
export function example(markdown) {
  const lines = markdown.split('\n'); const head = lines.findIndex((l) => /^\|\s*Debt\s*\|\s*Owed\s*\|\s*Cleared\s*\|\s*Still open\s*\|$/.test(l));
  assert.notEqual(head, -1, 'the README has the private example table');
  const rows = []; for (const l of lines.slice(head + 2)) { if (!l.startsWith('|')) break; rows.push(l.split('|').slice(1, -1).map((c) => c.replaceAll('*', '').trim())); }
  return rows;
}
const right = [...['Acacia owes Baobab', 'Baobab owes Cedar', 'Cedar owes Acacia'].map((name, i) => [name, owed[i], expected.cleared[i], expected.residual[i]]), ['Total', expected.totalOwed, expected.totalCleared, expected.totalOpen]];

test("the README's private example matches the tested 240 round", () => { assert.deepEqual(example(read('../../../README.md')), right); });
test('the check refuses the numbers that were once published by mistake', () => {
  const md = read('../../../README.md'); const wrong = md.replace('| Acacia owes Baobab | 100 | 80 | 20 |', '| Acacia owes Baobab | 100 | 90 | 10 |');
  assert.notEqual(wrong, md); assert.notDeepEqual(example(wrong), right);
});
test("the README's sentence about the public payments matches the fixture", () => {
  const net = [0, 1, 2].map((i) => Number(expected.cleared[i]) - Number(expected.cleared[(i + 2) % 3])); // what each party pays (+) or receives (-)
  assert.deepEqual(net.map(Math.sign), [1, -1, -1]); const says = (md) => md.includes(`So Acacia pays Baobab ${-net[1]} and Cedar ${-net[2]}, and those two payments are all the public sees.`);
  const md = read('../../../README.md'); assert.ok(says(md)); assert.ok(!says(md.replace('Acacia pays Baobab 10', 'Acacia pays Baobab 90')));
});
