import test from 'node:test';
import assert from 'node:assert/strict';
import {assistantReplyBlocks} from '../src/assistant-reply-model.js';

const fragment=(source,{start,end})=>source.slice(start,end);

test('long replies retain headings, bullet lists, explicit numbering and emphasis without requiring blank lines',()=>{
  const text='先熟悉 **基础语言**。\n### 学习顺序\n1. 写一页 HTML\n3、用 `fetch` 读取数据\n### 验收\n- ==验证错误状态==\n- 检查键盘操作';
  const [intro,heading,ordered,check,bullets]=assistantReplyBlocks(text);
  assert.deepEqual([intro.kind,heading.kind,ordered.kind,check.kind,bullets.kind],['paragraph','heading','ordered','heading','bullets']);
  assert.deepEqual(intro.parts.map(part=>[part.tag,fragment(text,part)]),[[undefined,'先熟悉 '],['strong','基础语言'],[undefined,'。']]);
  assert.equal(fragment(text,heading),'学习顺序');
  assert.deepEqual(ordered.items.map(item=>[item.number,fragment(text,item)]),[[1,'写一页 HTML'],[3,'用 `fetch` 读取数据']]);
  assert.deepEqual(ordered.items[1].parts.map(part=>[part.tag,fragment(text,part)]),[[undefined,'用 '],['code','fetch'],[undefined,' 读取数据']]);
  assert.deepEqual(bullets.items[0].parts.map(part=>[part.tag,fragment(text,part)]),[['mark','验证错误状态']]);
});

test('verified facts stay literal and older bold-only headings still read as sections',()=>{
  const fact='### 来源原文\n- 其中 **没有** 格式转换';
  const advice='**推荐练习**\n录制一段键盘操作。';
  const text=[fact,advice].join('\n\n');
  const rows=[{kind:'fact',text:fact},{kind:'suggestion',text:advice}];
  const blocks=assistantReplyBlocks(text,rows);
  assert.deepEqual(blocks.map(block=>block.kind),['fact','heading','paragraph']);
  assert.equal(fragment(text,blocks[0]),fact);
  assert.equal(fragment(text,blocks[1]),'推荐练习');
  assert.equal(assistantReplyBlocks(text,[{kind:'fact',text:'mismatched'}])[0].kind,'heading');
});

test('older plain paragraphs, decimals, tags and code stay safe literal text',()=>{
  const text='**可行。**\n1.5 小时 <script src="x">\n\n```js\nconst input = "<img>";\n```\n\n收尾。';
  const blocks=assistantReplyBlocks(text);
  assert.deepEqual(blocks.map(block=>block.kind),['paragraph','code','paragraph']);
  assert.equal(blocks[0].parts.map(part=>fragment(text,part)).join(''),'可行。\n1.5 小时 <script src="x">');
  assert.equal(fragment(text,blocks[1]),'const input = "<img>";');
});
