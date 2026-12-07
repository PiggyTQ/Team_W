import React from 'react';
import WorkspaceGuide from './WorkspaceGuide';

export default function WorkspaceContextBar({s,path,tab,search,page,parentPage,admin,hideGuide=false,link}) {
 const breadcrumbTab=path==='/assessment'&&tab==='准备总览'?'':tab;
 return <div className="workspace-contextbar"><div className="breadcrumbs">{link('/app',admin?'工作区':'我的职业规划')}<span>/</span>{parentPage&&<>{link(parentPage.to,parentPage.label)}<span>/</span></>}<span>{page}</span>{breadcrumbTab&&<><span>/</span><span>{breadcrumbTab}</span></>}</div><div className="workspace-context-actions"><span id="learning-tutor-slot"/>{!hideGuide&&path!=='/app'&&!admin&&s.logged&&path!=='/onboarding'&&<WorkspaceGuide key={path+tab} s={s} path={path} tab={tab} search={search} link={link}/>}</div></div>;
}
