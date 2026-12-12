export const FORM_PROJECT = 'accessible-form';
export const FORM_SKILL = 'frontend:form-errors';
export const FORM_CHECK = 'registration-simulation';
export const FORM_FIELDS = ['title', 'emailLabel', 'requiredMessage', 'formatMessage', 'failureMessage'];
const OPTIONS = ['required', 'validateFormat', 'retainInput', 'cancelOnEdit'];

export function formDesign(value = {}) {
  const record = typeof value === 'string' ? readFormDesign(value) : value;
  return {
    ...Object.fromEntries(FORM_FIELDS.map(key => [key, typeof record?.[key] === 'string' ? record[key].slice(0, 75) : ''])),
    ...Object.fromEntries(OPTIONS.map(key => [key, record?.[key] === true]))
  };
}

function readFormDesign(value) {
  try { return JSON.parse(value); } catch { return {}; }
}

// Shared by the exercise, fixture runner and the download. Keep it self-contained.
export function registrationFlow(design) {
  return {
    edit(state, email) {
      const cancel = state.status === 'waiting' && design.cancelOnEdit;
      return {
        email,
        status: cancel ? 'cancelled' : state.status === 'waiting' ? 'waiting' : 'idle',
        ticket: state.ticket + Number(cancel)
      };
    },
    submit(state) {
      if (state.status === 'waiting') return state;
      const email = state.email.trim();
      const status = !email && design.required ? 'required'
        : email && design.validateFormat && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'format'
        : 'waiting';
      return {...state, status, ticket: state.ticket + 1};
    },
    settle(state, ticket, outcome) {
      if (state.ticket !== ticket || state.status !== 'waiting') return state;
      const status = outcome === 'failure' ? 'failed' : outcome === 'timeout' ? 'retry' : 'success';
      return {...state, status, email: status === 'success' || design.retainInput ? state.email : ''};
    }
  };
}

export const emptyRegistration = {email: '', status: 'idle', ticket: 0};

const cases = [
  {id: 'empty', email: '', network: 'success'},
  {id: 'format', email: 'bad', network: 'success'},
  {id: 'success', email: 'a@example.invalid', network: 'success'},
  {id: 'failure', email: 'b@example.invalid', network: 'failure'},
  {id: 'edited', email: 'old@example.invalid', replacement: 'new@example.invalid', edited: true, network: 'success'},
  {id: 'timeout', email: 'c@example.invalid', network: 'timeout'}
];

export function runFormScenarios(design, actions = cases) {
  const form = registrationFlow(design);
  return actions.map(({id, email, network, edited, replacement}) => {
    const original = edited && replacement === undefined ? 'old@example.invalid' : email;
    const pending = form.submit({...emptyRegistration, email:original});
    const input = edited ? form.edit(pending, replacement ?? email) : pending;
    const result = form.settle(input, pending.ticket, network);
    return {id, state: result.status, retained: result.email};
  });
}

export function checkFormDesign(design) {
  const result = runFormScenarios(design);
  const [empty, format, success, failure, edited, timeout] = result;
  const form = registrationFlow(design);
  const pending = form.submit({...emptyRegistration, email: 'b@example.invalid'});
  const duplicate = form.submit(pending);
  const retry = form.submit(form.settle(pending, pending.ticket, 'failure'));
  const checks = {
    labels: !!(design.title.trim() && design.emailLabel.trim()),
    empty: empty.state === 'required' && !!design.requiredMessage.trim(),
    format: format.state === 'format' && !!design.formatMessage.trim(),
    success: success.state === 'success' && duplicate === pending,
    failure: failure.state === 'failed' && failure.retained === cases[3].email && !!design.failureMessage.trim()
      && form.settle(retry, retry.ticket, 'success').status === 'success',
    edited: edited.state === 'cancelled' && edited.retained === cases[4].replacement,
    timeout: timeout.state === 'retry' && timeout.retained === cases[5].email
  };
  const issues = Object.keys(checks).filter(key => !checks[key]);
  return {kind: FORM_CHECK, passed: issues.length === 0, issues};
}

export function formFeedback(design, en) {
  return {
    required: design.requiredMessage,
    format: design.formatMessage,
    waiting: en ? 'Submitting…' : '提交中…',
    failed: design.failureMessage,
    retry: en ? 'The request timed out. Try again.' : '本次提交超时，请重试。',
    cancelled: en ? 'Input changed. Submit again when ready.' : '输入已修改，请重新提交。',
    success: en ? 'Registration accepted in the simulation.' : '模拟报名成功。'
  };
}

export function formEvidence(design, language) {
  const en = language === 'en';
  return [
    en ? 'Registration form · local simulation' : '报名表单 · 本机模拟',
    (en ? 'Title: ' : '标题：') + design.title.trim(),
    (en ? 'Email label: ' : '邮箱标签：') + design.emailLabel.trim(),
    design.requiredMessage.trim(), design.formatMessage.trim(), design.failureMessage.trim(),
    en ? 'Scenarios checked: required, format, success, duplicate submission, failure and retry, edit while waiting, timeout.'
      : '已核对情境：必填、格式、成功、防重复提交、失败重试、等待时编辑、超时。'
  ].join('\n');
}

export function updatePracticeRecord(text, tag, record) {
  const prefix = '<!-- ' + tag + ' -->', suffix = '<!-- /' + tag + ' -->';
  const start = text.indexOf(prefix), end = text.indexOf(suffix, start + prefix.length);
  const block = [prefix, record, suffix].join('\n');
  if (start >= 0 && end >= 0) return text.slice(0, start) + block + text.slice(end + suffix.length);
  return [text, block].filter(Boolean).join('\n\n');
}

export function readPracticeRecord(text, tag) {
  const prefix = '<!-- ' + tag + ' -->', suffix = '<!-- /' + tag + ' -->';
  const start = text.indexOf(prefix), end = text.indexOf(suffix, start + prefix.length);
  return start >= 0 && end >= 0 ? text.slice(start + prefix.length, end).trim() : '';
}

export function careerFormDesign(text = '') {
  const record = readPracticeRecord(text,'registration-practice');
  if (!record) return undefined;
  const [, title, label, requiredMessage, formatMessage, failureMessage] = record.split('\n');
  const design = formDesign({
    title:title?.replace(/^(Title: |标题：)/,''),
    emailLabel:label?.replace(/^(Email label: |邮箱标签：)/,''),
    requiredMessage,formatMessage,failureMessage,
    required:true,validateFormat:true,retainInput:true,cancelOnEdit:true
  });
  return checkFormDesign(design).passed ? design : undefined;
}

const escaped = value => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const scriptJson = value => JSON.stringify(value).replace(/</g, '\\u003c');
const scriptId = 'avemly-registration-config';
export function designFromHtml(html = '') {
  const start = '<script type="application/json" id="' + scriptId + '">';
  const offset = html.indexOf(start);
  if (offset < 0) return undefined;
  const end = html.indexOf('</script>', offset);
  if (end < 0) return undefined;
  return formDesign(html.slice(offset + start.length, end));
}

export function registrationHtml(design, language) {
  const en = language === 'en';
  const copy = (zh, english) => escaped(en ? english : zh);
  return `<!doctype html>
<html lang="${en ? 'en' : 'zh-CN'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escaped(design.title)}</title>
<style>
body{background:#f6f9fc;color:#143450;font:1rem/1.6 system-ui,sans-serif;margin:0}
main{max-width:34rem;margin:auto;padding:1.5rem}
form,label{display:grid;gap:.5rem}form{gap:1rem}input,select,button{box-sizing:border-box;font:inherit;min-height:2.75rem;padding:.4rem .75rem;border:1px solid #728ca0;border-radius:.5rem}
button{background:#ffcc29;color:#143450}button:disabled{background:#e9eef1}p{margin:.5rem 0} [role="alert"]{color:#95251d}
</style>
</head>
<body><main>
<h1>${escaped(design.title)}</h1>
<p>${copy('本机练习。请使用演示邮箱。','Local exercise. Use a demo email address.')}</p>
<form novalidate>
<label>${escaped(design.emailLabel)}<input id="email" type="email" ${design.required ? 'required' : ''} placeholder="person@example.invalid" aria-describedby="feedback"></label>
<label>${copy('模拟响应','Simulated response')}<select id="outcome"><option value="success">${copy('成功','Success')}</option><option value="failure">${copy('失败','Failure')}</option><option value="timeout">${copy('超时','Timeout')}</option></select></label>
<button type="button">${copy('提交报名','Submit registration')}</button>
<p id="feedback" role="status" aria-live="polite"></p>
</form></main>
<script type="application/json" id="${scriptId}">${scriptJson(design)}</script>
<script>
const design = JSON.parse(document.getElementById('${scriptId}').textContent);
const flow = (${registrationFlow.toString()})(design);
const messages = ${scriptJson(formFeedback(design, en))};
const form = document.querySelector('form');
const email = document.getElementById('email');
const outcome = document.getElementById('outcome');
const button = form.querySelector('button');
const feedback = document.getElementById('feedback');
let state = ${scriptJson(emptyRegistration)};
function render() {
  const invalid = ['required','format'].includes(state.status);
  email.value = state.email;
  email.setAttribute('aria-invalid', String(invalid));
  button.disabled = state.status === 'waiting';
  feedback.setAttribute('role', invalid || state.status === 'failed' ? 'alert' : 'status');
  feedback.textContent = messages[state.status] || '';
  if (invalid) email.focus();
}
email.addEventListener('input', () => { state = flow.edit(state, email.value); render(); });
function submit() {
  if (button.disabled) return;
  state = flow.submit({...state, email: email.value});
  render();
  if (state.status !== 'waiting') return;
  const ticket = state.ticket, response = outcome.value;
  setTimeout(() => { state = flow.settle(state, ticket, response); render(); }, 650);
}
button.addEventListener('click', submit);
email.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); submit(); }
});
form.addEventListener('submit', event => { event.preventDefault(); submit(); });
</script>
</body></html>`;
}
