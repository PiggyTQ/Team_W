import assert from 'node:assert/strict';
import test from 'node:test';
import {diffResumeText} from '../src/resume-text-diff.js';

function compare(original, revised) {
  const parts = diffResumeText(original, revised);
  assert.equal(parts.filter(part => part.kind !== 'added').map(part => part.text).join(''), original);
  assert.equal(parts.filter(part => part.kind !== 'removed').map(part => part.text).join(''), revised);
  parts.forEach((part, index) => {
    assert.ok(part.text);
    assert.notEqual(part.kind, parts[index - 1]?.kind);
  });
  return parts;
}

test('resume diff keeps shared Chinese phrases between separate replacements', () => {
  assert.deepEqual(compare('负责项目上线，协调跨组联调。', '推动项目上线，组织跨组联调。'), [
    {kind:'removed', text:'负责'},
    {kind:'added', text:'推动'},
    {kind:'equal', text:'项目上线，'},
    {kind:'removed', text:'协调'},
    {kind:'added', text:'组织'},
    {kind:'equal', text:'跨组联调。'},
  ]);
});

test('resume diff marks complete English words', () => {
  assert.deepEqual(compare('Wrote a weekly status report.', 'Prepared a weekly progress report.'), [
    {kind:'removed', text:'Wrote'},
    {kind:'added', text:'Prepared'},
    {kind:'equal', text:' a weekly '},
    {kind:'removed', text:'status'},
    {kind:'added', text:'progress'},
    {kind:'equal', text:' report.'},
  ]);
});

test('resume diff preserves multiline whitespace and Unicode graphemes', () => {
  const before = '  🧑🏽‍💻\t调试 Python 与 SQL。\r\n\r\n复核 Cafe\u0301。 ';
  const after = '  👩🏻‍💻\t优化 Python 与 SQL。\n\n复核 Café。  ';
  const parts = compare(before, after);
  assert.ok(parts.some(({kind, text}) => kind === 'removed' && text.includes('🧑🏽‍💻')));
  assert.ok(parts.some(({kind, text}) => kind === 'added' && text.includes('👩🏻‍💻')));
  assert.ok(parts.some(({kind, text}) => kind === 'equal' && text.includes('Python 与 SQL。')));
});

test('resume diff supports empty, unchanged, and one-sided edits', () => {
  assert.deepEqual(compare('', ''), []);
  assert.deepEqual(compare('跟进报告', '跟进报告'), [{kind:'equal', text:'跟进报告'}]);
  assert.deepEqual(compare('Used SQL.', 'Used SQL and Python.'), [
    {kind:'equal', text:'Used SQL'},
    {kind:'added', text:' and Python'},
    {kind:'equal', text:'.'},
  ]);
  assert.deepEqual(compare('Used SQL and Python.', 'Used SQL.'), [
    {kind:'equal', text:'Used SQL'},
    {kind:'removed', text:' and Python'},
    {kind:'equal', text:'.'},
  ]);
});

test('resume diff bounds completely different long passages and preserves common edges', () => {
  const before = '开头：' + '！'.repeat(4000) + '结束';
  const after = '开头：' + '？'.repeat(4000) + '结束';
  assert.deepEqual(compare(before, after), [
    {kind:'equal', text:'开头：'},
    {kind:'removed', text:'！'.repeat(4000)},
    {kind:'added', text:'？'.repeat(4000)},
    {kind:'equal', text:'结束'},
  ]);
  assert.equal(compare('！'.repeat(4500), '？'.repeat(4500)).length, 2);
});
