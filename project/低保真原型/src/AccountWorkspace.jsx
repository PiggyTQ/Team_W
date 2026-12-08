import React,{useId,useRef,useState} from 'react';
import DisclosureContent from './DisclosureContent';
import {useLanguage} from './i18n/render';
import {avatarChoices,accountAvatar} from './account-avatar-model';
export function AccountAvatar({preferences={},size=40}){return <img className="account-avatar-image" src={accountAvatar(preferences.avatar)} width={size} height={size} alt=""/>;}
export default function AccountWorkspace({s,user,update,link,live,children}){
 const en=useLanguage()==='en',t=(zh,enText)=>en?enText:zh;
 const [editing,setEditing]=useState(false),[name,setName]=useState(s.preferences.displayName||''),[error,setError]=useState(''),[busy,setBusy]=useState(false),file=useRef(null);
 const nameFormId=useId();
 const patch=value=>update(prev=>({...prev,preferences:{...prev.preferences,...value}}));
 const upload=async event=>{const input=event.target,f=input.files?.[0];if(!f)return;setError('');setBusy(true);let bitmap;
  try{if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024)throw Error();bitmap=await createImageBitmap(f);if(bitmap.width>10000||bitmap.height>10000)throw Error();const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),side=Math.min(bitmap.width,bitmap.height);ctx.fillStyle='#fff8e8';ctx.fillRect(0,0,256,256);ctx.drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,256,256);const avatar=c.toDataURL('image/jpeg',.75);if(avatar.length>=120000)throw Error();patch({avatar});}
  catch{setError(t('请选择 5 MB 以内的 JPG、PNG 或 WebP 图片。','Choose a JPG, PNG or WebP image under 5 MB.'));}finally{bitmap?.close();input.value='';setBusy(false);}
 };
 const all=React.Children.toArray(children),heading=all.find(e=>e.props.accountRole==='heading'),security=all.find(e=>e.props.accountRole==='security'),knowledge=all.find(e=>e.props.accountRole==='knowledge');
 const content=all.filter(e=>e!==heading&&e!==security&&e!==knowledge);
 return <div className="settings-focus-page account-redesign">
  {heading}
  <section className="account-identity"><div className="account-portrait"><AccountAvatar preferences={s.preferences} size={112}/><details className="account-avatar-picker"><summary>{t('更换头像','Change avatar')}</summary><div><h3>{t('选择你的头像','Choose your avatar')}</h3><div className="account-avatar-options">{avatarChoices.map((src,i)=><button type="button" key={src} aria-label={t('选择头像','Choose avatar')+' '+(i+1)} aria-pressed={accountAvatar(s.preferences.avatar)===src} onClick={()=>patch({avatar:src})}><img src={src} alt=""/></button>)}</div><button type="button" disabled={busy} onClick={()=>file.current.click()}>{busy?t('正在处理…','Processing…'):t('上传自己的图片','Upload your image')}</button><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-label={t('上传头像','Upload avatar')} hidden onChange={upload}/><p>{t('JPG、PNG、WebP · 最大 5 MB · 自动居中裁切','JPG, PNG, WebP · up to 5 MB · centered crop')}</p>{error&&<p role="alert">{error}</p>}</div></details></div>
  <div className="account-identity-copy"><span className="account-eyebrow">{t('我的个人空间','MY PERSONAL SPACE')}</span><h2>{s.preferences.displayName||t('让准备更贴近自己','Make this space your own')}</h2><p className="account-email">{user?.email||t('本机演示账户','Local demo account')}</p><DisclosureContent as="form" open={editing} id={nameFormId} className="account-name-form" onSubmit={e=>{e.preventDefault();patch({displayName:name.trim().slice(0,60)});setEditing(false);}}><label>{t('显示名称','Display name')}<input value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label><button className="primary">{t('保存名称','Save name')}</button><button type="button" data-disclosure-trigger onClick={()=>setEditing(false)}>{t('取消','Cancel')}</button></DisclosureContent>{!editing&&<button type="button" aria-expanded={false} aria-controls={nameFormId} onClick={()=>{setName(s.preferences.displayName||'');setEditing(true);}}>{t('编辑个人名片','Edit profile')}</button>}<small>{live?t('头像与名称随账户保存。简历联系资料需单独核对。','Avatar and name are saved to your account. Resume contact details are confirmed separately.'):t('头像与名称保存在当前浏览器。','Avatar and name are stored in this browser.')}</small></div>
  <img className="account-identity-art" src="/illustrations/cheese-scenes/report.png" alt="" aria-hidden="true"/>
  </section>
  <div className="account-shell-grid"><div className="account-main-column">{content}</div><aside className="account-side-column"><section className="account-record-summary"><h2>{t('我的准备记录','My preparation records')}</h2><p>{t('按事实积累，随时回看。','Keep a record. Pick up where you left off.')}</p><div>{[[s.claims.length,t('材料','Materials'),'/assessment'],[s.tasks.length,t('行动','Actions'),'/plan'],[s.reports.length,t('报告','Reports'),'/reports']].map(([n,label,to])=><React.Fragment key={to}>{link(to,<><strong>{n}</strong><span>{label}</span></>)}</React.Fragment>)}</div></section>{security}{knowledge}</aside></div>
 </div>;
}
