import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {solve} from './reference/solution.mjs';

const read = async file => JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'));
const expected = solve(await read('./input/fixture.json'));
if (process.argv.includes('--reference')) {
  const frozen = await read('./reference/result.json');
  assert.deepEqual(frozen,expected);
  console.log(JSON.stringify({passed:true,records:expected.rows.length,review:expected.review}));
} else {
  const submitted = await read('./result.json');
  assert.deepEqual(submitted,expected);
  console.log(JSON.stringify({passed:true,records:expected.rows.length,review:expected.review}));
}
