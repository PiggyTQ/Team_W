import React, {useId, useRef, useState} from 'react';
import {checkFormDesign, emptyRegistration, formDesign, formFeedback, registrationFlow, registrationHtml} from './registration-practice';
import './registration-practice.css';

const fields = [
  ['title', '表单标题', 'Form title', '例如：校园活动报名', 'e.g. Campus activity registration'],
  ['emailLabel', '邮箱字段标签', 'Email field label', '例如：报名邮箱', 'e.g. Registration email'],
  ['requiredMessage', '必填提示', 'Missing email message', '例如：请输入报名邮箱', 'e.g. Enter your registration email'],
  ['formatMessage', '格式错误提示', 'Invalid email message', '例如：请输入含域名的邮箱', 'e.g. Enter an email with a domain'],
  ['failureMessage', '提交失败提示', 'Submission failure message', '例如：提交失败，邮箱已保留，请重试', 'e.g. Submission failed. Your email is still here. Try again.']
];

const behaviors = [
  ['required', '邮箱必填', 'Require an email'],
  ['validateFormat', '检查邮箱格式', 'Validate email format'],
  ['retainInput', '失败或超时后保留输入', 'Preserve input after failure or timeout'],
  ['cancelOnEdit', '等待时编辑，忽略旧响应', 'Ignore the old response if the input changes']
];

const criteria = [
  ['labels', '表单有标题和明确的邮箱标签', 'Form title and email label are present'],
  ['empty', '空邮箱显示必填提示', 'An empty email triggers the required message'],
  ['format', '错误格式显示纠错提示', 'An invalid email triggers a correction message'],
  ['success', '有效邮箱可提交，等待时阻止重复提交', 'A valid email submits once while waiting'],
  ['failure', '失败后保留邮箱并可重试', 'A failure preserves the email and allows retry'],
  ['edited', '等待时改值，旧响应不会覆盖新状态', 'Editing while waiting invalidates the old response'],
  ['timeout', '超时后保留邮箱并可重试', 'A timeout preserves the email for retry']
];

export default function RegistrationWorkbench({language, initialDesign, initialReview = '', needsReview = false, imported = false,
    onSubmit, submitLabel, next, submitBusy = false, deliveryNote}) {
  const en = language === 'en', tx = (zh, english) => en ? english : zh;
  const [design, setDesign] = useState(() => formDesign(initialDesign));
  const [check, setCheck] = useState(() => initialDesign ? checkFormDesign(formDesign(initialDesign)) : null);
  const [review, setReview] = useState(initialReview);
  const [revision, setRevision] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const titleId = useId();
  function edit(key, value) {
    setDesign(current => ({...current, [key]:value}));
    setCheck(null);
    setRevision(current => current + 1);
    setSubmitted(false);
  }
  function exportHtml() {
    const url = URL.createObjectURL(new Blob([registrationHtml(design, language)], {type:'text/html;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'index.html';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="applied-practice registration-workbench" aria-labelledby={titleId} data-i18n="off">
    <header>
      <h3 id={titleId}>{tx('制作报名表单', 'Build a registration form')}</h3>
      <p>{tx('活动报名需要一个可纠错、可重试的邮箱表单。先配置字段与响应行为，再用演示邮箱试填。','This event needs an email form that handles mistakes and retries. Configure the fields and behavior, then try it with a demo address.')}</p>
      {imported&&<p className="registration-note">{tx('已带入之前保存的表单，可直接试填或修改。','Your previously saved form is loaded. You can test or edit it here.')}</p>}
    </header>
    <div className="registration-columns">
      <div className="registration-builder">
        <h4>{tx('字段与提示', 'Fields and messages')}</h4>
        {fields.map(([key, zh, english, sample, example]) => <label className={key==='failureMessage'?'registration-field registration-field-wide':'registration-field'} key={key}>
          <span>{tx(zh, english)}</span>
          <input data-form-field={key} value={design[key]} maxLength={75} placeholder={tx(sample, example)}
            onChange={event => edit(key, event.target.value)}/>
        </label>)}
        <fieldset className="registration-behaviors">
          <legend>{tx('响应行为', 'Response behavior')}</legend>
          {behaviors.map(([key, zh, english]) => <label key={key}>
            <input data-form-option={key} type="checkbox" checked={design[key]} onChange={event => edit(key, event.target.checked)}/>
            {tx(zh, english)}
          </label>)}
        </fieldset>
      </div>
      <RegistrationPreview key={revision} design={design} language={language}/>
    </div>
    <div className="registration-delivery">
      <div className="applied-practice-actions">
        <button type="button" className={check?.passed && onSubmit ? undefined : 'primary'} onClick={() => setCheck(checkFormDesign(design))}>
          {tx('运行场景检查', 'Run scenario checks')}
        </button>
        <button type="button" disabled={!check?.passed} onClick={exportHtml}>{tx('下载可运行 HTML', 'Download runnable HTML')}</button>
      </div>
      {check && <>
        <p role="status" className={check.passed ? 'registration-passed' : 'registration-issue'}>
          {check.passed ? tx('模拟场景全部通过。请再用键盘试填，核对标签、焦点与提示。','All simulation scenarios passed. Try the form with a keyboard to review labels, focus and messages.')
            : tx('请根据下面的结果调整字段或响应行为。','Use the results below to revise the fields or behavior.')}
        </p>
        <ul className="registration-checks">
          {criteria.map(([id, zh, english]) => <li key={id} data-issue={check.issues.includes(id) || undefined}>
            <strong>{check.issues.includes(id) ? tx('待修正', 'Revise') : tx('通过', 'Passed')}</strong>{tx(zh, english)}
          </li>)}
        </ul>
      </>}
      {check?.passed && onSubmit && <>
        {needsReview && <label className="registration-field registration-review">
          <span>{tx('复核依据与待验证项', 'Review evidence and remaining checks')}</span>
          <textarea value={review} maxLength={1600} rows={3} onChange={event => {setReview(event.target.value);setSubmitted(false);}}
            placeholder={tx('记录一次键盘操作、失败后怎样重试，以及仍待验证的情况。','Record a keyboard check, how you retried after failure, and what still needs testing.')}/>
          <small>{tx('至少填写 20 字符。','Enter at least 20 characters.')}</small>
        </label>}
        <div className="applied-practice-actions">
          <button className="primary" type="button" disabled={submitBusy || (needsReview && review.trim().length < 20)} onClick={() => {
            setSubmitted(onSubmit(design, review.trim()) !== false);
          }}>{submitLabel}</button>
          {submitted && !submitBusy && next}
        </div>
      </>}
      {deliveryNote && <p className="registration-note">{deliveryNote}</p>}
    </div>
  </section>;
}

function RegistrationPreview({design, language}) {
  const en = language === 'en', tx = (zh, english) => en ? english : zh;
  const [state, setState] = useState(emptyRegistration);
  const [outcome, setOutcome] = useState('success');
  const current = useRef(emptyRegistration);
  const field = useRef(null);
  const feedback = useId();
  const flow = registrationFlow(design);
  const messages = formFeedback(design, en);
  const waiting = state.status === 'waiting';
  const invalid = state.status === 'required' || state.status === 'format';

  function set(next) {
    current.current = next;
    setState(next);
  }

  function submit(event) {
    event.preventDefault();
    const next = flow.submit(current.current);
    if (next === current.current) return;
    set(next);
    if (next.status === 'required' || next.status === 'format') field.current?.focus();
    if (next.status === 'waiting') {
      const input = field.current;
      setTimeout(() => {
        if (input?.isConnected) set(flow.settle(current.current, next.ticket, outcome));
      }, 650);
    }
  }

  return <section className="registration-preview" aria-label={tx('表单预览','Form preview')}>
    <h4>{tx('表单预览', 'Form preview')}</h4>
    <form noValidate onSubmit={submit} aria-busy={waiting}>
      <h5>{design.title || tx('未命名表单', 'Untitled form')}</h5>
      <label className="registration-field">
        <span>{design.emailLabel || tx('邮箱标签待填写', 'Email label to be added')}</span>
        <input type="email" ref={field} value={state.email} required={design.required} aria-invalid={invalid || undefined}
          aria-describedby={feedback} placeholder="person@example.invalid"
          onChange={event => set(flow.edit(current.current, event.target.value))}/>
      </label>
      <label className="registration-field">
        <span>{tx('模拟响应','Simulated response')}</span>
        <select value={outcome} onChange={event => setOutcome(event.target.value)}>
          <option value="success">{tx('成功','Success')}</option>
          <option value="failure">{tx('失败','Failure')}</option>
          <option value="timeout">{tx('超时','Timeout')}</option>
        </select>
      </label>
      <button type="submit" className="primary" disabled={waiting}>{waiting ? messages.waiting : tx('试填并提交', 'Try submitting')}</button>
      <p id={feedback} className={invalid || state.status === 'failed' ? 'registration-issue' : undefined}
        role={invalid || state.status === 'failed' ? 'alert' : 'status'}>{messages[state.status] || (state.status === 'idle'
          ? tx('请使用演示邮箱，提交只在本机模拟。','Use a demo email address. Submission runs locally.') : tx('请先在编辑区填写对应提示。','Add the corresponding message in the builder.'))}</p>
    </form>
  </section>;
}
