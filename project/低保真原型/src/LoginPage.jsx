import React, {useEffect, useRef, useState} from 'react';
import {preload} from 'react-dom';
import ProductIcon from './ProductIcon';
import BrandLogo from './BrandLogo';
import LoginBiteMark from './LoginBiteMark';
import {useLanguage} from './i18n/render';
import LoginNookScene from './LoginNookScene';
import {loginCheeseModelUrl} from './login-cheese-assets';
import {authMessage} from './auth-contract';

const publicAnchors=['how','directions','case-study','questions'];

const companionTimeoutMs = 12_000;
const loadingHintDelayMs = 600;
const loadingHandoffGraceMs = 180;
const copy = {
  zh: {
    login:'登录 chee', signup:'创建 chee 账户', recovery:'找回密码', back:'返回首页', backToLogin:'返回登录',
    loginIntro:'继续探索职业方向，保存你的实践记录。', taskIntro:'登录后，继续刚才的操作。', signupIntro:'兴趣和经历可以在进入后慢慢补充。',
    registeredIntro:'注册成功，请输入刚才设置的密码登录。',
    loading:'正在打开账户页面…',
    newAccount:'还没有账户？', existingAccount:'已有账户？',
    navigation:'首页导航', publicLinks:['如何使用','了解 IT 职业','项目案例','使用疑问'],
    email:'邮箱', password:'密码', forgot:'忘记密码？', show:'显示密码', hide:'隐藏密码',
    signIn:'登录', create:'创建账户', reset:'申请重置密码', checking:'正在验证…',
    recoverIntro:'输入你的账户邮箱，申请密码重置。',
    policy:'使用 8–128 个字符，至少包含大写字母、小写字母、数字、符号中的两类。大小写和空格须完全匹配。',
    agree:'我已阅读并同意下方账户使用与隐私说明', legal:'账户使用与隐私说明',
    legalText:'邮箱用于登录，密码以加盐哈希保存。个人资料按账户保存，你可以选择发送给 AI 的材料。注销会删除在线数据，备份最长保留 14 天。',
    demoNote:'演示模式，请使用虚构的邮箱和密码。', demoEmail:'演示邮箱', demoPassword:'模拟密码', demoPasswordHint:'至少 4 位模拟密码',
    demoReset:'模拟找回（不发邮件）', demoRecovery:'模拟找回请求已受理，没有发送邮件。',
    demoAgree:'我同意下方的演示隐私说明', demoLegal:'演示模式与隐私', demoLegalText:'演示记录保存在当前浏览器。请勿输入真实密码或敏感信息。',
    demoFail:'模拟认证失败', demoPasswordFailure:'模拟密码错误', demoRestore:'通过账户地址重新打开',
    companion:'芝识分子', tap:'轻碰芝识分子', actions:'和芝识分子互动', greet:'打个招呼', think:'想一想', rest:'休息 / 唤醒',
    welcome:'嗨！很高兴见到你。', reading:'我在旁边读会儿书。', stow:'等我收好书。', recoil:'哎哟，揉揉脑袋。',
    privacy:'我先闭上眼睛。', thinking:'让我想一想。', resting:'我休息一会儿。', error:'可以再试一次。'
  },
  en: {
    login:'Sign in to chee', signup:'Create a chee account', recovery:'Reset your password', back:'Back to home', backToLogin:'Back to sign in',
    loginIntro:'Explore careers and keep a record of your practice.', taskIntro:'Sign in to pick up where you left off.', signupIntro:'You can add interests and experience after you join.',
    registeredIntro:'Account created. Sign in with the password you just set.',
    loading:'Opening the account page…',
    newAccount:'New to chee?', existingAccount:'Already have an account?',
    navigation:'Home navigation', publicLinks:['How it works','Explore IT careers','Project case study','Using the site'],
    email:'Email', password:'Password', forgot:'Forgot password?', show:'Show password', hide:'Hide password',
    signIn:'Sign in', create:'Create account', reset:'Request password reset', checking:'Verifying…',
    recoverIntro:'Enter your account email to request a password reset.',
    policy:'Use 8–128 characters and at least two types: uppercase letters, lowercase letters, numbers or symbols. Case and spaces must match exactly.',
    agree:'I have read and agree to the account and privacy notes below', legal:'Account and privacy notes',
    legalText:'Sign in with your email. Passwords are stored as salted hashes. Your records are saved to your account, and you choose which materials to share with AI. Deleting your account removes live data. Backups expire within 14 days.',
    demoNote:'Demo mode. Use a made-up email address and password.', demoEmail:'Demo email', demoPassword:'Demo password', demoPasswordHint:'At least 4 made-up characters',
    demoReset:'Simulate recovery (no email sent)', demoRecovery:'Demo recovery request received. No email was sent.',
    demoAgree:'I agree to the demo and privacy terms below', demoLegal:'Demo mode and privacy', demoLegalText:'Demo records stay in this browser. Keep real passwords and sensitive information private.',
    demoFail:'Simulate authentication failure', demoPasswordFailure:'Simulate incorrect password', demoRestore:'Reopen the account page',
    companion:'Cheese Scholar', tap:'Give Cheese Scholar a gentle tap', actions:'Interact with Cheese Scholar', greet:'Say hello', think:'Think together', rest:'Rest / wake',
    welcome:'Hi! It’s lovely to meet you.', reading:'I’ll read a little while you type.', stow:'Let me put my book away.', recoil:'Oh! A little head rub.',
    privacy:'Eyes closed.', thinking:'Let me think.', resting:'Taking a little rest.', error:'You can try again.'
  }
};

export default function LoginPage({mode,onModeChange,form,setField,onSubmit,onCancel,onFailure,onPasswordFailure,onAuthFeedbackClear,onRestore,error,authFeedback,languageSwitch,returningToTask,registrationComplete,live=false,busy=false,fieldErrors={}}) {
  const language=useLanguage(), c=copy[language], register=mode==='注册', recovery=mode==='找回';
  const [showPassword,setShowPassword]=useState(false), [focus,setFocus]=useState(''), [recoverySent,setRecoverySent]=useState(false);
  const [greeting,setGreeting]=useState(false);
  const [reaction,setReaction]=useState(0), [reacting,setReacting]=useState(false);
  const [activity,setActivity]=useState('idle'), [sceneActivity,setSceneActivity]=useState('');
  const [companionLoadState,setCompanionLoadState]=useState('loading');
  const [biteFinished,setBiteFinished]=useState(false);
  const [showLoadingHint,setShowLoadingHint]=useState(false);
  const companionLoading=companionLoadState==='loading';
  const opening=companionLoading||!biteFinished;
  const heading=useRef(null), password=useRef(null), greetTimer=useRef(null), reactionTimer=useRef(null);
  const openingStartedAt=useRef(performance.now());

  function clearCompanionAction() {
    clearTimeout(greetTimer.current);
    clearTimeout(reactionTimer.current);
    setGreeting(false);
    setReacting(false);
  }

  useEffect(()=>{
    if (opening) return;
    if (registrationComplete) password.current?.focus();
    else heading.current?.focus({preventScroll:true});
  },[mode,opening,registrationComplete]);
  useEffect(()=>{setShowPassword(false);},[mode]);
  useEffect(()=>{
    // Fetch during the bite, then initialize WebGL once its animation completes.
    preload(loginCheeseModelUrl,{as:'fetch',crossOrigin:'anonymous'});
  },[]);
  useEffect(()=>{
    if (!companionLoading||!biteFinished) return;
    const remaining=loadingHintDelayMs-(performance.now()-openingStartedAt.current);
    const timer=setTimeout(()=>setShowLoadingHint(true),Math.max(loadingHandoffGraceMs,remaining));
    return ()=>clearTimeout(timer);
  },[companionLoading,biteFinished]);
  useEffect(()=>()=>{clearTimeout(greetTimer.current);clearTimeout(reactionTimer.current);},[]);

  function changeMode(next) {
    if (next===mode) return;
    clearCompanionAction();
    setActivity('idle');
    setSceneActivity('');
    setFocus('');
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
  const passwordDescription=[fieldErrors.password&&'auth-password-error',error&&'auth-error',live&&register&&'auth-password-policy',registrationComplete&&'auth-intro'].filter(Boolean).join(' ');
  const submitText=recovery?(live?c.reset:c.demoReset):register?c.create:c.signIn;
  const intro=recovery?c.recoverIntro:register?c.signupIntro:registrationComplete?c.registeredIntro:returningToTask?c.taskIntro:c.loginIntro;

  return <><div className="auth-page auth-nook-page auth-entry" data-i18n="off" inert={opening} data-opening={opening} data-secret={hiding} data-focus={focus} data-mode={recovery?'recovery':register?'register':'login'}>
    <header className="auth-masthead">
      <a className="auth-brand" href="/" onClick={handleHome} title={c.back}><BrandLogo/></a>
      <nav className="auth-site-links" aria-label={c.navigation}>
        {publicAnchors.map((id,index)=><a href={'/#'+id} key={id}>{c.publicLinks[index]}</a>)}
      </nav>
      <div className="auth-top-actions">
        <a className="auth-home-link" href="/" onClick={handleHome}>
          <ProductIcon name="arrowBack" size={18}/>{c.back}
        </a>
        {languageSwitch}
      </div>
    </header>
    <main className="auth-layout" id="main">
      <section className="auth-form-region" aria-labelledby="auth-heading">
        <div className="auth-form-content">
          <h1 id="auth-heading" tabIndex={-1} ref={heading}>{recovery?c.recovery:register?c.signup:c.login}</h1>
          <p className="auth-intro" id="auth-intro" aria-live="polite">{intro}</p>
          <form className="auth-form" noValidate={live} aria-busy={busy} onSubmit={handleSubmit}
            onFocus={handleFocus} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocus('');}}>
            <div className="auth-field">
              <label htmlFor="auth-email">{c.email}</label>
              <div className="auth-input">
                <ProductIcon className="auth-input-icon" name="mail" accent={false} size={24}/>
                <input id="auth-email" name="email" aria-label={live?c.email:c.demoEmail} type="email" autoComplete="email"
                  autoCapitalize="none" spellCheck={false} readOnly={busy} required maxLength={254} placeholder="you@example.com"
                  value={form.email||''} onChange={event=>{setRecoverySent(false);setField('email',event.target.value);onAuthFeedbackClear?.();}}
                  aria-invalid={Boolean(fieldErrors.email||authFeedback)}
                  aria-describedby={fieldErrors.email?'auth-email-error':authFeedback?'auth-error':!live?'auth-demo-note':undefined}/>
              </div>
              {errorMessage('email')}
            </div>
            {!recovery&&<>
              <div className="auth-field auth-password-group">
                <label className="auth-password-label" htmlFor="auth-password">{c.password}</label>
                <div className="auth-password auth-input">
                  <ProductIcon className="auth-input-icon" name="lock" accent={false} size={24}/>
                  <input key={mode} ref={password} id="auth-password" aria-label={live?c.password:c.demoPassword} name="password"
                    type={showPassword?'text':'password'} autoComplete={register?'new-password':'current-password'}
                    autoCapitalize="none" spellCheck={false} readOnly={busy} required minLength={live?undefined:4}
                    placeholder={live?undefined:c.demoPasswordHint} onChange={onAuthFeedbackClear}
                    aria-invalid={Boolean(fieldErrors.password||authFeedback)} aria-describedby={passwordDescription||undefined}/>
                  <button type="button" className="auth-eye-toggle" onClick={()=>setShowPassword(value=>!value)}
                    aria-label={showPassword?c.hide:c.show} aria-pressed={showPassword}>
                    <ProductIcon name={showPassword?'eyeOff':'eye'} accent={false} size={24}/>
                  </button>
                </div>
                {!register&&<button className="auth-text-button auth-forgot" type="button" disabled={busy} onClick={()=>changeMode('找回')}>{c.forgot}</button>}
                {errorMessage('password')}
                {live&&register&&<p className="auth-password-policy" id="auth-password-policy">{c.policy}</p>}
              </div>
              {register&&<div className="auth-register-options">
                <label className="auth-agree">
                  <input name="agree" type="checkbox" disabled={busy} checked={form.agree||false}
                    aria-invalid={Boolean(fieldErrors.agree)} aria-describedby={fieldErrors.agree?'auth-agree-error':undefined}
                    onChange={event=>{setField('agree',event.target.checked);onAuthFeedbackClear?.();}}/>
                  <span>{live?c.agree:c.demoAgree}</span>
                </label>
                {errorMessage('agree')}
              </div>}
            </>}
            {error&&<p className="auth-error" id="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy}>
              {busy?c.checking:submitText}<ProductIcon name="arrow" size={26}/>
            </button>
            {recovery&&recoverySent&&<p className="auth-feedback" role="status">{c.demoRecovery}</p>}
          </form>
          {recovery?<button className="auth-text-button auth-recover-back" type="button" disabled={busy} onClick={()=>changeMode('登录')}>
            <ProductIcon name="arrowBack" size={18}/>{c.backToLogin}
          </button>:<p className="auth-switch">
            {register?c.existingAccount:c.newAccount}{' '}
            <button className="auth-text-button" type="button" disabled={busy} onClick={()=>changeMode(register?'登录':'注册')}>
              {register?c.signIn:c.create}
            </button>
          </p>}
          {!live&&<p className="auth-demo-note" id="auth-demo-note">{c.demoNote}</p>}
          <details className="auth-demo-details">
            <summary><ProductIcon name="shield" accent={false} size={24}/>{live?c.legal:c.demoLegal}</summary>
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
            <img className="auth-studio-props" src="/mascot/auth-studio-props.webp" alt="" draggable="false" width="1254" height="1254"/>
            <LoginNookScene showLoadingPoster={false} startRendering={biteFinished} loadTimeoutMs={companionTimeoutMs} onLoadState={setCompanionLoadState}
              secret={hiding} focus={focus} greeting={greeting} reaction={reaction} reactionActive={reacting}
              activity={activity} error={Boolean(error)} authFeedback={authFeedback} language={language}
              onReact={react} onMotionState={setSceneActivity} label={c.tap}/>
          </div>
          <details className="auth-companion-interactions">
            <summary>{c.actions}<ProductIcon name="chevronDown" size={16}/></summary>
            <div className="auth-cheese-actions" role="group" aria-label={c.actions}>
              {[['greet','hand'],['think','brain'],['rest','moon']].map(([action,icon])=>
                <button key={action} type="button" onClick={()=>interact(action)} aria-pressed={action==='greet'?undefined:activity===action}
                  aria-label={c[action]} title={c[action]}><ProductIcon name={icon} size={20}/></button>)}
            </div>
          </details>
          <p className="auth-nook-speech" role="status" aria-atomic="true">{caption}</p>
        </div>
      </section>
    </main>
  </div>
  <div className="auth-entry-loader" data-i18n="off" aria-hidden={!opening}>
    <LoginBiteMark onPlaybackFinished={setBiteFinished}/>
    <div role="status" className="auth-entry-loader-status">
      {showLoadingHint && <>
        <span className="auth-entry-loader-ring" aria-hidden="true"/>
        <span>{c.loading}</span>
      </>}
    </div>
  </div>
  </>;
}
