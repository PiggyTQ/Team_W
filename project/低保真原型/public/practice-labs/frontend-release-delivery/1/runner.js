'use strict';

const lab = globalThis.practiceBrowserLab;
const settings = new URLSearchParams(location.search);
const language = settings.get('lang') === 'en' ||
  !settings.has('lang') && !navigator.language.toLowerCase().startsWith('zh') ? 'en' : 'zh';
const text = (zh, en) => language === 'zh' ? zh : en;
const element = id => document.getElementById(id);
const source = element('source');
const preview = element('preview');
const checkButton = element('check');
const saveButton = element('save');
const status = element('status');
const results = element('results');
const embedded = window.parent !== window;

document.documentElement.lang = text('zh-CN', 'en');
document.title = lab.title[language];
element('title').textContent = lab.title[language];
element('brief').textContent = lab.brief[language];
element('steps-heading').textContent = text('完成步骤', 'Steps to complete');
element('source-label').textContent = text('你的 HTML、CSS 和 JavaScript', 'Your HTML, CSS and JavaScript');
element('preview-label').textContent = text('浏览器预览', 'Browser preview');
element('checks-heading').textContent = text('浏览器检查', 'Browser checks');
element('run').textContent = text('运行预览', 'Run preview');
checkButton.textContent = text('运行检查', 'Run checks');
element('download').textContent = text('下载我的 HTML', 'Download my HTML');
saveButton.textContent = text('保存到本次任务', 'Save to this task');
element('scope').textContent = text(
  '检查覆盖已列交互和代码请求的焦点目标。实际键盘顺序、辅助技术及其他环境仍需手动复核。',
  'Checks cover the listed interactions and focus targets requested by the code. Manually review keyboard order, assistive technology and other environments.');
element('reference').textContent = text('完成后对照参考实现', 'Compare the reference after working through the task');
preview.title = text('你的界面预览', 'Preview of your interface');
source.value = lab.starter;
for (const step of lab.steps) {
  const entry = document.createElement('li');
  entry.textContent = step[language];
  element('steps').append(entry);
}

// Serialized into an opaque-origin frame. The frame receives only the scenario,
// and replies with a self-check result without access to account data.
async function checkInFrame(scenario, id) {
  const normalize = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  const issue = message => { throw new Error(message); };
  let requestedFocus;
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (options) {
    requestedFocus = this;
    focus.call(this, options);
  };
  try {
    for (const [index, action] of scenario.entries()) {
      if (action.type === 'wait') {
        await new Promise(resolve => setTimeout(resolve, action.ms));
        continue;
      }
      const nodes = document.querySelectorAll(action.selector);
      const node = nodes[0];
      if (action.type === 'assert') {
        const position = index + 1;
        if (action.count !== undefined && nodes.length !== action.count) issue(position + ' · ' + action.selector + ' · count');
        if (action.count === 0) continue;
        if (!node) issue(position + ' · ' + action.selector + ' · missing');
        if (action.text !== undefined && !normalize(node.textContent).includes(normalize(action.text))) issue(position + ' · ' + action.selector + ' · text');
        if (action.value !== undefined && node.value !== action.value) issue(position + ' · ' + action.selector + ' · value');
        if (action.attribute && node.getAttribute(action.attribute) !== (action.equals ?? null)) issue(position + ' · ' + action.selector + ' · ' + action.attribute);
        if (action.focusRequested && requestedFocus !== node) issue(position + ' · ' + action.selector + ' · focus target');
        if (action.disabled !== undefined && Boolean(node.disabled) !== action.disabled) issue(position + ' · ' + action.selector + ' · disabled');
        if (action.maxScrollWidth !== undefined && node.scrollWidth > action.maxScrollWidth) issue(position + ' · ' + action.selector + ' · overflow');
        continue;
      }
      if (!node) issue((index + 1) + ' · ' + action.selector + ' · missing');
      if (action.type === 'click') node.click();
      if (action.type === 'focus') node.focus();
      if (action.type === 'fill' || action.type === 'select') {
        node.value = action.value;
        node.dispatchEvent(new Event('input', {bubbles: true}));
        node.dispatchEvent(new Event('change', {bubbles: true}));
      }
      if (action.type === 'press') node.dispatchEvent(new KeyboardEvent('keydown', {key: action.key, bubbles: true, cancelable: true}));
    }
    parent.postMessage({type:'lab-check', id, passed:true}, '*');
  } catch (failure) {
    parent.postMessage({type:'lab-check', id, passed:false, diagnostic:String(failure.message).slice(0, 180)}, '*');
  }
}

const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">';
const literal = value => JSON.stringify(value).replace(/</g, '\\u003c');
function isolatedPage(code, scenario, id) {
  const script = scenario
    ? '<script>addEventListener("load",()=>(' + checkInFrame.toString() + ')(' + literal(scenario) + ',' + literal(id) + '),{once:true});</script>'
    : '';
  const beginning = /^\s*(?:<!doctype html>\s*)?(?:<html(?:\s[^>]*)?>\s*)?<head(?:\s[^>]*)?>/i.exec(code);
  return beginning
    ? beginning[0] + csp + script + code.slice(beginning[0].length)
    : '<!doctype html><head>' + csp + script + '</head>' + code.replace(/^\s*<!doctype html>/i, '');
}

function runCase(test, code) {
  const id = crypto.randomUUID?.() || Date.now() + '-' + Math.random();
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts allow-forms');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  frame.className = 'test-frame';
  frame.style.width = (test.width || 600) + 'px';
  return new Promise(resolve => {
    const finish = outcome => {
      window.removeEventListener('message', receive);
      clearTimeout(timer);
      frame.remove();
      resolve(outcome);
    };
    const receive = event => {
      if (event.source !== frame.contentWindow || event.origin !== 'null' ||
          event.data?.type !== 'lab-check' || event.data.id !== id) return;
      finish({passed: event.data.passed === true, diagnostic: String(event.data.diagnostic || '').slice(0, 180)});
    };
    const timer = setTimeout(() => finish({passed:false, diagnostic:text('检查超时','Check timed out')}), 6000);
    window.addEventListener('message', receive);
    frame.srcdoc = isolatedPage(code, test.actions, id);
    document.body.append(frame);
  });
}

element('run').addEventListener('click', () => {
  preview.srcdoc = isolatedPage(source.value);
});
checkButton.addEventListener('click', async () => {
  const code = source.value;
  checkButton.disabled = true;
  results.replaceChildren();
  status.textContent = text('正在运行浏览器用例…', 'Running browser cases…');
  let passed = 0;
  for (const test of lab.cases) {
    const outcome = await runCase(test, code);
    if (outcome.passed) passed++;
    const item = document.createElement('li');
    item.dataset.pass = String(outcome.passed);
    item.textContent = (outcome.passed ? text('通过 · ', 'Pass · ') : text('待修 · ', 'Review · ')) +
      test.title[language] + (outcome.diagnostic ? ' (' + outcome.diagnostic + ')' : '');
    results.append(item);
  }
  status.textContent = text(passed + ' / ' + lab.cases.length + ' 项通过', passed + ' / ' + lab.cases.length + ' passed');
  checkButton.disabled = false;
});
element('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([source.value], {type:'text/html;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'index.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

if (embedded) {
  const main = document.querySelector('main');
  const notifyHeight = () => window.parent.postMessage({
    type:'practice-lab-height', lab:lab.id, height:Math.ceil(main.getBoundingClientRect().height),
  }, location.origin);
  new ResizeObserver(notifyHeight).observe(main);
  window.addEventListener('message', event => {
    if (event.source !== window.parent || event.origin !== location.origin || event.data?.lab !== lab.id) return;
    if (event.data.type === 'practice-lab-init') {
      saveButton.hidden = event.data.editable !== true;
      if (typeof event.data.html === 'string' && event.data.html.trim()) source.value = event.data.html;
      preview.srcdoc = isolatedPage(source.value);
      notifyHeight();
    }
    if (event.data.type === 'practice-lab-saved') {
      status.textContent = event.data.saved ? text('HTML 已保存到任务草稿。','HTML saved to the task draft.') :
        text('保存失败。请下载 HTML 保留当前版本。','Saving failed. Download the HTML to keep this version.');
    }
  });
  saveButton.addEventListener('click', () => {
    window.parent.postMessage({type:'practice-lab-save', lab:lab.id, html:source.value}, location.origin);
  });
}
preview.srcdoc = isolatedPage(source.value);
