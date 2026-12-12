const mdn = 'https://developer.mozilla.org/en-US';
const learn = mdn + '/docs/Learn_web_development';
const copy = (zh, en) => ({zh, en});

export const LEARNING_LIBRARY_VERSION = 'learning-library-20261204-v1';

function frontend(id, skillIds, prerequisites, aliases, title, summary, deliverable, href, kind = 'lesson') {
  return {
    id, version: 1, career: 'frontend', skillIds, prerequisites, minutes: 60, kind,
    aliases, title, summary, deliverable, href, source: {label:'MDN', href, language:'en'},
  };
}

export const baselineLearningResources = [
  frontend('frontend-html-structure', ['semantic-html'], [], ['HTML', '语义化 HTML', '网页结构', 'semantic HTML'],
    copy('语义化 HTML 与页面结构', 'Semantic HTML and page structure'),
    copy('用标题、区块、列表和链接搭起一页内容。', 'Structure a page with headings, sections, lists and links.'),
    copy('一份包含页眉、主体、标题层级和链接的 HTML 文件。', 'An HTML file with a header, main content, a heading hierarchy and links.'),
    mdn + '/curriculum/core/semantic-html/'),
  frontend('frontend-html-form', ['semantic-html', 'form-errors'], ['frontend-html-structure'], ['HTML 表单', '标签', 'forms', 'labels', '表单'],
    copy('HTML 表单和字段标签', 'HTML forms and field labels'),
    copy('用原生表单控件表达输入、必填和提交。', 'Use native controls for input, required values and submission.'),
    copy('一份可用键盘填写和提交的表单，字段均有标签。', 'A keyboard-operable form with a label for each input.'),
    learn + '/Core/Structuring_content/HTML_forms'),
  frontend('frontend-css-box', ['responsive-css'], ['frontend-html-structure'], ['CSS', '盒模型', 'Box model', 'margin', 'padding'],
    copy('CSS 盒模型与卡片样式', 'CSS box model and card styling'),
    copy('区分内容、内边距、边框与外边距，用开发者工具核对尺寸。', 'Distinguish content, padding, border and margin, then inspect dimensions in DevTools.'),
    copy('一张样式明确的卡片和两组盒模型尺寸记录。', 'A styled card and two measurements of its box model.'),
    learn + '/Core/Styling_basics/Box_model'),
  frontend('frontend-css-flexbox', ['responsive-css'], ['frontend-css-box'], ['CSS', 'Flexbox', '弹性布局', '轴线', 'flex'],
    copy('用 Flexbox 排列内容', 'Arrange content with Flexbox'),
    copy('试用主轴、交叉轴、间距和换行，把卡片排成可伸缩的一组。', 'Use axes, spacing and wrapping to arrange a flexible group of cards.'),
    copy('一组在宽屏横排、变窄时会换行的卡片。', 'A row of cards that wraps on narrow screens.'),
    learn + '/Core/CSS_layout/Flexbox'),
  frontend('frontend-css-grid', ['responsive-css'], ['frontend-css-box'], ['CSS', 'Grid', '网格布局', 'CSS Grid'],
    copy('用 CSS Grid 划分行与列', 'Define rows and columns with CSS Grid'),
    copy('尝试定义网格轨道与间距，比较二维布局和 Flexbox 的用途。', 'Define grid tracks and gaps and compare a two-dimensional layout with Flexbox.'),
    copy('一个包含两种列数、间距合理的卡片网格。', 'A card grid with two column configurations and consistent spacing.'),
    learn + '/Core/CSS_layout/Grids'),
  frontend('frontend-css-responsive', ['responsive-css'], ['frontend-css-flexbox', 'frontend-css-grid'], ['CSS', '响应式', '媒体查询', 'responsive layout', 'media queries'],
    copy('响应式布局与小屏检查', 'Responsive layout and narrow-screen checks'),
    copy('根据内容调整列数，检查窄屏、长标题和横向溢出。', 'Adapt the columns to the content and check narrow screens, long headings and overflow.'),
    copy('一页可在不同宽度阅读的页面和两组屏幕宽度的检查记录。', 'A responsive page and inspection notes for two screen widths.'),
    learn + '/Core/CSS_layout/Responsive_Design'),
  frontend('frontend-js-expressions', ['js-fundamentals'], [], ['JavaScript', 'JS', '变量', '条件', '数据类型', 'variables', 'conditionals'],
    copy('JavaScript 变量、数据类型与条件', 'JavaScript values, variables and conditions'),
    copy('在浏览器控制台练习值、比较和条件分支。', 'Practice values, comparisons and branches in the browser console.'),
    copy('一段把三种输入分成不同状态的脚本。', 'A script that classifies three inputs into different states.'),
    mdn + '/curriculum/core/javascript-fundamentals/'),
  frontend('frontend-js-functions', ['js-fundamentals'], ['frontend-js-expressions'], ['JavaScript', 'JS', '函数', '参数', '返回值', 'functions'],
    copy('把重复逻辑写成函数', 'Turn repeated logic into functions'),
    copy('将参数、处理步骤和返回值写明，覆盖正常值与边界值。', 'Make the parameters, processing and return value explicit, including boundary inputs.'),
    copy('两个可重复调用的函数和四组输入输出记录。', 'Two reusable functions and four recorded input-output cases.'),
    learn + '/Core/Scripting/Functions'),
  frontend('frontend-js-arrays', ['js-fundamentals'], ['frontend-js-functions'], ['JavaScript', 'JS', '数组', '筛选', '遍历', 'arrays', 'filter'],
    copy('用数组组织和筛选数据', 'Organize and filter data with arrays'),
    copy('练习读取、添加、遍历和筛选数据列表。', 'Read, add, iterate over and filter values in a list.'),
    copy('一段根据条件筛选并输出任务名称的脚本。', 'A script that filters tasks and prints their names.'),
    learn + '/Core/Scripting/Arrays'),
  frontend('frontend-dom-manipulation', ['dom-events'], ['frontend-html-form', 'frontend-js-arrays'], ['DOM', 'DOM 查询', 'DOM 操作', '节点', 'DOM manipulation', 'querySelector'],
    copy('用 DOM 查询和更新页面', 'Find and update page content with the DOM'),
    copy('查询元素、用文本更新内容、创建列表项并移除节点。', 'Find an element, update its text, create list entries and remove nodes.'),
    copy('一份由数组渲染生成、可以添加项目的页面列表。', 'A page list rendered from an array and able to accept new items.'),
    learn + '/Core/Scripting/DOM_scripting'),
  frontend('frontend-dom-event-handling', ['dom-events', 'form-errors'], ['frontend-dom-manipulation'], ['DOM', 'DOM 事件', 'JavaScript', '事件委托', '事件监听', 'event delegation', 'form submit'],
    copy('处理点击、提交与事件委托', 'Handle clicks, submission and event delegation'),
    copy('监听表单 submit 事件，处理默认行为，并用父级监听器接收列表操作。', 'Listen for form submission, handle its default behavior and receive list actions at the parent.'),
    copy('一个能用键盘提交、能移除动态条目的列表。', 'A list with keyboard submission and removal of dynamically added items.'),
    learn + '/Core/Scripting/Events'),
  frontend('frontend-mini-project', ['frontend-project', 'semantic-html', 'responsive-css', 'js-fundamentals', 'dom-events'], ['frontend-css-responsive', 'frontend-dom-event-handling'], ['前端项目', '综合练习', '结课项目', 'JavaScript project', 'HTML CSS DOM'],
    copy('综合练习：交互式学习清单', 'Final exercise: interactive learning checklist'),
    copy('参考 MDN 的动态列表示例，把此前的表单、布局和 JS 练习组合成一个学习清单。', 'Adapt the MDN dynamic list exercise into a learning checklist using your form, layout and JavaScript work.'),
    copy('带添加、完成与删除操作的网页，附窄屏和键盘测试记录。', 'A web page with add, complete and delete actions, plus narrow-screen and keyboard test notes.'),
    learn + '/Core/Scripting/DOM_scripting#creating_a_dynamic_shopping_list', 'project'),
];

const normalize = value => String(value ?? '').normalize('NFKC').toLowerCase().trim();
const skillsOf = skill => normalize(skill).split(',').map(value => value.trim()).filter(Boolean);
const termsOf = query => query.match(/[a-z\d+#-]+(?:\.[a-z\d+#-]+)*|\p{Script=Han}{2,}/gu) || [];

function searchScore(row, query, terms) {
  const titles = [row.title.zh, row.title.en, row.id, ...row.skillIds, ...(row.aliases || [])].map(normalize);
  if (titles.includes(query)) return 200;
  if (titles.some(title => title.includes(query))) return 100;
  const matched = terms.filter(term => term.length >= 2 && titles.some(title => title.includes(term))).length;
  if (matched) return 2 + matched;
  if (titles.some(title => title.length >= 3 && query.includes(title))) return 1;
  return 0;
}

export function searchLearningResources(rows, {q = '', career = '', skill = '', resource = '', limit = 50, offset = 0} = {}, version = LEARNING_LIBRARY_VERSION) {
  const query = normalize(q).slice(0, 160).replace(/\b(react|vue)\.js\b/gu,'$1');
  const scope = normalize(career).slice(0, 48);
  const skillIds = [...new Set(skillsOf(skill))].slice(0, 12);
  const limitNumber = Number(limit);
  const max = Number.isInteger(limitNumber) && limitNumber > 0 ? Math.min(limitNumber, 100) : 50;
  const offsetNumber = Number(offset);
  const start = Number.isSafeInteger(offsetNumber) && offsetNumber > 0 ? offsetNumber : 0;
  const available = rows.filter(row => !scope || row.career === scope);
  const missingSkillIds = skillIds.filter(id => !available.some(row => row.skillIds.includes(id)));
  const candidates = available.filter(row => (!resource || row.id === resource) && (!skillIds.length || skillIds.some(id => row.skillIds.includes(id))));
  const terms = termsOf(query);
  const matches = query ? candidates.map(row => ({row, score: searchScore(row, query, terms)}))
    .filter(result => result.score > 0).sort((left, right) => right.score - left.score).map(result => result.row) : candidates;
  const titles = new Map(rows.map(row => [row.id, row.title]));
  const items = matches.slice(start, start + max).map(row => ({...row, prerequisiteTitles: row.prerequisites.map(id => titles.get(id) || copy(id, id))}));
  const hasQuery = Boolean(query || scope || skillIds.length || resource);
  const gap = hasQuery && (!matches.length || missingSkillIds.length) ? {query, career:scope, skillIds:missingSkillIds.length ? missingSkillIds : skillIds} : null;
  return {items, total:matches.length, missingSkillIds, gap, version};
}

export function learningLibraryRoute(filters = {}) {
  const params = new URLSearchParams({tab:'学习资料库'});
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  return '/learning?' + params;
}
