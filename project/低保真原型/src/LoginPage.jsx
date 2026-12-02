import React, {useEffect, useRef, useState} from 'react';
import ProductIcon from './ProductIcon';
import BrandLogo from './BrandLogo';
import {useLanguage} from './i18n/render';
import LoginNookScene from './LoginNookScene';
import {authMessage} from './auth-contract';

const copy = {
  zh: {
    login:'登录', signup:'注册', recovery:'找回密码', back:'返回首页', backToLogin:'返回登录', action:'账户操作',
    email:'邮箱', password:'密码', forgot:'忘记密码？', show:'显示密码', hide:'隐藏密码',
    signIn:'登录', create:'创建账户', reset:'申请重置密码', checking:'正在验证…',
    recoverIntro:'输入你的账户邮箱，申请密码重置。',
    policy:'使用 8–128 个字符，至少包含大写字母、小写字母、数字、符号中的两类。大小写和空格须完全匹配。',
    agree:'我已阅读并同意下方账户使用与隐私说明', legal:'账户使用与隐私说明',
    legalText:'邮箱用于登录；服务开放后可通过验证流程确认邮箱归属。密码仅以加盐哈希保存。服务器记录必要同意与可撤销会话，个人记录按账户保存。课程已接入，AI 与邮件找回按服务配置和授权范围开放。注销会删除在线数据，权限保护的服务器备份最长保留 14 天。',
    demoNote:'演示模式。请使用示例邮箱和模拟密码。', demoEmail:'示例邮箱', demoPassword:'模拟密码', demoPasswordHint:'至少 4 位模拟密码',
    demoReset:'模拟找回（不发邮件）', demoRecovery:'模拟找回请求已受理，没有发送邮件。',
    demoAgree:'我已阅读并同意下方原型使用说明', demoLegal:'原型使用与隐私说明', demoLegalText:'记录仅保存在当前浏览器。演示未接入真实认证、AI 或后台，请勿输入真实密码或敏感资料。',
    demoFail:'模拟认证失败', demoPasswordFailure:'模拟密码错误', demoRestore:'通过账户地址重新打开',
    companion:'芝识分子', tap:'轻碰芝识分子', actions:'伙伴互动', greet:'打个招呼', think:'想一想', rest:'休息 / 唤醒',
    welcome:'嗨！很高兴见到你。', reading:'我在旁边读会儿书。', stow:'等我收好书。', recoil:'哎哟，揉揉脑袋。',
    privacy:'我先闭上眼睛。', thinking:'让我想一想。', resting:'我休息一会儿。', error:'可以再试一次。'
  },
  en: {
    login:'Sign in', signup:'Sign up', recovery:'Reset your password', back:'Back to home', backToLogin:'Back to sign in', action:'Account action',
    email:'Email', password:'Password', forgot:'Forgot password?', show:'Show password', hide:'Hide password',
    signIn:'Sign in', create:'Create account', reset:'Request password reset', checking:'Verifying…',
    recoverIntro:'Enter your account email to request a password reset.',
    policy:'Use 8–128 characters and at least two types: uppercase letters, lowercase letters, numbers or symbols. Case and spaces must match exactly.',
    agree:'I have read and agree to the account and privacy notes below', legal:'Account and privacy notes',
    legalText:'Your email is used for sign-in. Ownership can be confirmed through the verification flow when available. Passwords are stored as salted hashes. The server stores consent and revocable sessions. Your records are stored by account. Courses are connected. AI and recovery email depend on service availability and authorization. Deleting your account removes live data. Permission-protected server backups expire within 14 days.',
    demoNote:'Demo mode. Use a sample email and a made-up password.', demoEmail:'Sample email', demoPassword:'Demo password', demoPasswordHint:'At least 4 made-up characters',
    demoReset:'Simulate recovery (no email sent)', demoRecovery:'Demo recovery request received. No email was sent.',
    demoAgree:'I have read and agree to the prototype notes below', demoLegal:'Prototype usage and privacy', demoLegalText:'Records stay in this browser. Authentication, AI and backend services are simulated. Do not enter real passwords or sensitive information.',
    demoFail:'Simulate authentication failure', demoPasswordFailure:'Simulate incorrect password', demoRestore:'Reopen the account page',
    companion:'Cheese Scholar', tap:'Give Cheese Scholar a gentle tap', actions:'Companion interactions', greet:'Say hello', think:'Think together', rest:'Rest / wake',
    welcome:'Hi! It’s lovely to meet you.', reading:'I’ll read a little while you type.', stow:'Let me put my book away.', recoil:'Oh! A little head rub.',
    privacy:'Eyes closed.', thinking:'Let me think.', resting:'Taking a little rest.', error:'You can try again.'
  }
};

export default function LoginPage({mode,onModeChange,form,setField,onSubmit,onCancel,onFailure,onPasswordFailure,onAuthFeedbackClear,onRestore,error,authFeedback,languageSwitch,live=false,busy=false,fieldErrors={}}) {
  const language=useLanguage(), c=copy[language], register=mode==='注册', recovery=mode==='找回';
  const [showPassword,setShowPassword]=useState(false), [focus,setFocus]=useState(''), [recoverySent,setRecoverySent]=useState(false);
  const [greeting,setGreeting]=useState(false);
  const [reaction,setReaction]=useState(0), [reacting,setReacting]=useState(false);
  const [activity,setActivity]=useState('idle'), [sceneActivity,setSceneActivity]=useState('');
  const heading=useRef(null), greetTimer=useRef(null), reactionTimer=useRef(null);

  function clearCompanionAction() {
    clearTimeout(greetTimer.current);
    clearTimeout(reactionTimer.current);
    setGreeting(false);
    setReacting(false);
  }

  useEffect(()=>{
    heading.current?.focus({preventScroll:true});
  },[mode]);
  useEffect(()=>()=>{clearTimeout(greetTimer.current);clearTimeout(reactionTimer.current);},[]);

  function changeMode(next) {
    if (next===mode) return;
    clearCompanionAction();
    setActivity('idle');
    setSceneActivity('');
    setFocus('');
    setShowPassword(false);
    setRecoverySent(false);
    onModeChange(next);
  }

  function interact(next) {
    clearCompanionAction();
    if (next==='greet') {
      setActivity('idle');
      setGreeting(true);
      greetTimer.current=setTimeout(()=>setGreeting(false),2800);
    } else {
      setActivity(activity===next?'idle':next);
    }
  }

  function react() {
    clearCompanionAction();
    setReaction(value=>value+1);
    setReacting(true);
    reactionTimer.current=setTimeout(()=>setReacting(false),2400);
  }

  function handleFocus(event) {
    setFocus(event.target.closest('.auth-password')?'password':event.target.name||'');
    if (event.target.name) {
      clearCompanionAction();
      setActivity('idle');
    }
  }

  function handleSubmit(event) {
    if (recovery&&!live) setRecoverySent(true);
    onSubmit(event);
  }

  function handleHome(event) {
    if (event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey) return;
    event.preventDefault();
    onCancel();
  }

  function errorMessage(field) {
    return fieldErrors[field]&&<p className="auth-field-error" id={`auth-${field}-error`} role="alert">{authMessage(fieldErrors[field],language)}</p>;
  }

  const hiding=focus==='password'||showPassword||busy;
  const sceneIsActive=sceneActivity&&sceneActivity!=='fallback';
  const sceneText={reading:c.reading,'stow-for-reaction':c.stow,recoil:c.recoil,rest:c.resting,'auth-error':c.error};
  const actionText=greeting?c.welcome:activity==='think'?c.thinking:activity==='rest'?c.resting:'';
  const fallbackText=focus==='email'?c.reading:reacting?c.recoil:actionText;
  const caption=error?c.error:hiding?c.privacy:sceneIsActive?(sceneText[sceneActivity]||actionText):fallbackText;
  const passwordDescription=[fieldErrors.password&&'auth-password-error',error&&'auth-error',live&&register&&'auth-password-policy'].filter(Boolean).join(' ');
  const submitText=recovery?(live?c.reset:c.demoReset):register?c.create:c.signIn;

  return <div className="auth-page auth-nook-page auth-entry" data-i18n="off" data-secret={hiding} data-focus={focus} data-mode={recovery?'recovery':register?'register':'login'}>
    <header className="auth-masthead">
      <a className="auth-brand" href="/" onClick={handleHome}><BrandLogo/></a>
      <div className="auth-top-actions">
        <a className="auth-home-link" href="/" onClick={handleHome}><ProductIcon name="arrowBack" size={18}/>{c.back}</a>
        {languageSwitch}
      </div>
    </header>
    <main className="auth-layout" id="main">
      <section className="auth-form-region" aria-labelledby="auth-heading">
        <div className="auth-form-content">
          <h1 id="auth-heading" tabIndex={-1} ref={heading}>{recovery?c.recovery:register?c.signup:c.login}</h1>
          {recovery
            ? <p className="auth-recover-intro">{live?c.recoverIntro:c.demoNote}</p>
            : <div className="auth-modes" role="group" aria-label={c.action}>
              {[['登录',c.login],['注册',c.signup]].map(([value,label])=>
                <button key={value} type="button" disabled={busy} aria-pressed={mode===value} onClick={()=>changeMode(value)}>{label}</button>)}
            </div>}
          <form className="auth-form" noValidate={live} aria-busy={busy} onSubmit={handleSubmit}
            onFocus={handleFocus} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocus('');}}>
            <div className="auth-field">
              <label htmlFor="auth-email">{c.email}</label>
              <input id="auth-email" name="email" aria-label={live?c.email:c.demoEmail} type="email" autoComplete="email"
                autoCapitalize="none" spellCheck={false} readOnly={busy} required maxLength={254} placeholder="you@example.com"
                value={form.email||''} onChange={event=>{setRecoverySent(false);setField('email',event.target.value);onAuthFeedbackClear?.();}}
                aria-invalid={Boolean(fieldErrors.email||authFeedback)}
                aria-describedby={fieldErrors.email?'auth-email-error':authFeedback?'auth-error':!live&&!recovery?'auth-demo-note':undefined}/>
              {errorMessage('email')}
            </div>
            {!recovery&&<>
              <div className="auth-field auth-password-group">
                <label htmlFor="auth-password">{c.password}</label>
                <div className="auth-password">
                  <input key={mode} id="auth-password" aria-label={live?c.password:c.demoPassword} name="password"
                    type={showPassword?'text':'password'} autoComplete={register?'new-password':'current-password'}
                    autoCapitalize="none" spellCheck={false} readOnly={busy} required minLength={live?undefined:4}
                    placeholder={live?undefined:c.demoPasswordHint} onChange={onAuthFeedbackClear}
                    aria-invalid={Boolean(fieldErrors.password||authFeedback)} aria-describedby={passwordDescription||undefined}/>
                  <button type="button" className="auth-eye-toggle" onClick={()=>setShowPassword(value=>!value)}
                    aria-label={showPassword?c.hide:c.show} aria-pressed={showPassword}>
                    <ProductIcon name={showPassword?'eyeOff':'eye'} size={20}/>
                  </button>
                </div>
                {errorMessage('password')}
              </div>
              <div className="auth-mode-options">
                {/* This slot takes the actual localized registration height in both modes. */}
                <div className="auth-register-options" inert={!register} aria-hidden={!register}>
                  {live&&<p className="auth-password-policy" id="auth-password-policy">{c.policy}</p>}
                  <label className="auth-agree">
                    <input name="agree" type="checkbox" disabled={!register||busy} checked={form.agree||false}
                      aria-invalid={Boolean(fieldErrors.agree)} aria-describedby={fieldErrors.agree?'auth-agree-error':undefined}
                      onChange={event=>{setField('agree',event.target.checked);onAuthFeedbackClear?.();}}/>
                    <span>{live?c.agree:c.demoAgree}</span>
                  </label>
                  {errorMessage('agree')}
                </div>
                {!register&&<button className="auth-text-button auth-forgot" type="button" disabled={busy} onClick={()=>changeMode('找回')}>{c.forgot}</button>}
              </div>
            </>}
            {error&&<p className="auth-error" id="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy?c.checking:submitText}<ProductIcon name="arrow" size={20}/>
            </button>
            {recovery&&recoverySent&&<p className="auth-feedback" role="status">{c.demoRecovery}</p>}
          </form>
          {recovery&&<button className="auth-text-button auth-recover-back" type="button" disabled={busy} onClick={()=>changeMode('登录')}>
            <ProductIcon name="arrowBack" size={18}/>{c.backToLogin}
          </button>}
          {!live&&!recovery&&<p className="auth-demo-note" id="auth-demo-note">{c.demoNote}</p>}
          <details className="auth-demo-details">
            <summary>{live?c.legal:c.demoLegal}</summary>
            <p>{live?c.legalText:c.demoLegalText}</p>
            {!live&&<div>
              <button className="auth-text-button" type="button" onClick={onFailure}>{c.demoFail}</button>
              {!register&&!recovery&&<button className="auth-text-button" type="button" onClick={onPasswordFailure}>{c.demoPasswordFailure}</button>}
              <button className="auth-text-button" type="button" onClick={onRestore}>{c.demoRestore}</button>
            </div>}
          </details>
        </div>
      </section>
      <section className="auth-world auth-nook-world" aria-label={c.companion}>
        <div className="auth-companion">
          <div className="auth-nook-stage">
            <LoginNookScene secret={hiding} focus={focus} greeting={greeting} reaction={reaction} reactionActive={reacting}
              activity={activity} error={Boolean(error)} authFeedback={authFeedback} language={language}
              onReact={react} onMotionState={setSceneActivity} label={c.tap}/>
          </div>
          <div className="auth-cheese-actions" role="group" aria-label={c.actions}>
            {[['greet','hand'],['think','brain'],['rest','moon']].map(([action,icon])=>
              <button key={action} type="button" onClick={()=>interact(action)} aria-pressed={action==='greet'?undefined:activity===action}
                aria-label={c[action]} title={c[action]}><ProductIcon name={icon} size={20}/></button>)}
          </div>
          <p className="auth-nook-speech" role="status" aria-atomic="true">{caption}</p>
        </div>
      </section>
    </main>
  </div>;
}
