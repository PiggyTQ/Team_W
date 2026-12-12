import React, {useState} from 'react';
import {baselineLearningResources, learningLibraryRoute, searchLearningResources} from '../shared/learning-library.mjs';
import {useCatalog} from './CatalogData';
import {displayPublicText, useLanguage} from './i18n/render';
import {careers} from './model';
import ProductIcon from './ProductIcon';
import LearningDiscussion from './LearningDiscussion';
import {learningResourceRef} from './project-tutor-context';
import './learning-library.css';

const PAGE_SIZE = 12;

export default function LearningLibrary({url, live, move, link}) {
  const language = useLanguage();
  const en = language === 'en';
  const tx = (zh, english) => en ? english : zh;
  const params = new URL(url, location.origin).searchParams;
  const q = params.get('q') || '';
  const career = careers.some(row => row.id === params.get('career')) ? params.get('career') : '';
  const skill = params.get('skill') || '';
  const resource = params.get('resource') || '';
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage <= 100 ? rawPage : 1;
  const filters = {q, career, skill, resource};
  const request = {...filters, limit:PAGE_SIZE, offset:(page - 1) * PAGE_SIZE};
  const requestPath = '/api/learning-library?' + new URLSearchParams(request);
  return <section className="learning-library" data-i18n="off" aria-labelledby="learning-library-title">
    <header className="learning-library-intro">
      <ProductIcon name="book" size={34}/>
      <div>
        <h2 id="learning-library-title">{tx('查找学习资料','Find learning resources')}</h2>
        <p>{tx('按技能找教程、案例和练习。标注的用时包含建议的动手练习。','Find tutorials, case studies and exercises by skill. Estimated time includes the suggested hands-on work.')}</p>
      </div>
    </header>
    <LibrarySearch key={q + ':' + career} {...{q, career, tx}} submit={value => move(learningLibraryRoute(value))}/>
    {(skill || resource) && <div className="learning-library-filter-note">
      <span>{resource ? tx('正在查看指定资料','Showing a linked resource') : tx('已按地图技能筛选','Filtered by a skill from the map')}</span>
      {link(learningLibraryRoute({career}), tx('取消此筛选','Clear this filter'))}
    </div>}
    <LibraryResults key={requestPath} {...{requestPath, request, filters, language, tx, live, page, link}}/>
  </section>;
}

function LibrarySearch({q, career, submit, tx}) {
  const [query, setQuery] = useState(q);
  const [direction, setDirection] = useState(career);
  return <form className="learning-library-search" role="search" aria-label={tx('检索学习资料','Search learning resources')}
    onSubmit={event => {event.preventDefault();submit({q:query.trim(),career:direction});}}>
    <label>
      <span>{tx('资料名称或技能','Resource or skill')}</span>
      <input type="search" value={query} maxLength={160} onChange={event => setQuery(event.target.value)}
        placeholder={tx('例如 Flexbox、JavaScript','For example, Flexbox or JavaScript')}/>
    </label>
    <label>
      <span>{tx('职业方向','Career direction')}</span>
      <select value={direction} onChange={event => setDirection(event.target.value)}>
        <option value="">{tx('全部方向','All directions')}</option>
        {careers.map(row => <option key={row.id} value={row.id}>{displayPublicText(row.name)}</option>)}
      </select>
    </label>
    <button type="submit" className="primary"><ProductIcon name="search" size={17} accent={false}/>{tx('搜索资料','Search resources')}</button>
  </form>;
}

function LibraryResults({requestPath, request, filters, language, tx, live, page, link}) {
  const catalog = useCatalog(live ? requestPath : null);
  if (live && catalog.loading) return <p className="learning-library-state" role="status">{tx('正在读取资料…','Loading resources…')}</p>;
  if (live && catalog.error) return <div className="learning-library-state" role="alert">
    <p>{tx('资料暂时无法读取。','Learning resources are temporarily unavailable.')}</p>
    <button type="button" onClick={catalog.retry}>{tx('重试','Try again')}</button>
  </div>;
  const results = live ? catalog.data : searchLearningResources(baselineLearningResources, request);
  const pages = Math.ceil(results.total / PAGE_SIZE);
  if (!results.items.length) return <div className="learning-library-state" role="status">
    <h3>{results.total ? tx('这一页没有资料','There are no resources on this page') : tx('没有找到已发布的资料','No published resources found')}</h3>
    {!results.total && <p>{tx('换一个关键词，或扩大搜索方向。','Try another term or broaden the career filter.')}</p>}
    {link(learningLibraryRoute(results.total ? filters : {}), results.total ? tx('回到第一页','Return to the first page') : tx('查看全部资料','Browse all resources'), 'button')}
  </div>;
  const detail=filters.resource&&results.items.length===1;
  const context={intent:'learning',career:filters.career||results.items[0].career,refs:results.items.map(learningResourceRef)};
  const label=detail?results.items[0].title[language]:tx('学习资料库','Learning resource library');
  return <LearningDiscussion context={context} contextLabel={label} launcherKind="resources">
    <p className="learning-library-count" role="status">{tx(`找到 ${results.total} 项资料`, `${results.total} ${results.total === 1 ? 'resource' : 'resources'}`)}</p>
    <div className="learning-library-list">
      {results.items.map(item => <ResourceCard key={item.id} {...{item, language, tx, link}}/>) }
    </div>
    {pages > 1 && <nav className="learning-library-pages" aria-label={tx('资料结果分页','Resource results pages')}>
      {page > 1 && link(learningLibraryRoute({...filters, page:page - 1}), tx('上一页','Previous page'), 'button')}
      <span>{tx(`第 ${page} / ${pages} 页`, `Page ${page} of ${pages}`)}</span>
      {page < pages && link(learningLibraryRoute({...filters, page:page + 1}), tx('下一页','Next page'), 'button')}
    </nav>}
  </LearningDiscussion>;
}

function ResourceCard({item, language, tx, link}) {
  const category = {lesson:tx('教程','Lesson'), project:tx('综合练习','Final exercise'), reference:tx('参考资料','Reference')}[item.kind];
  const sourceLanguage = {en:tx('英文原文','English source'), zh:tx('中文原文','Chinese source'), multi:tx('中英双语','Chinese and English')}[item.source.language];
  const openText = tx('打开资料','Open resource');
  const title = item.title[language];
  return <article className="learning-library-card" data-learning-resource={item.id} aria-labelledby={'library-card-' + item.id}>
    <div className="learning-library-meta"><span>{category}</span><span>{item.source.label}</span><span>{sourceLanguage}</span>
      {item.minutes && <span>{tx(`约 ${item.minutes} 分钟`,`About ${item.minutes} min`)}</span>}
    </div>
    <h3 id={'library-card-' + item.id}>{title}</h3>
    <p>{item.summary[language]}</p>
    {item.deliverable[language] && <p className="learning-library-output"><strong>{tx('练习产物','Deliverable')}</strong>{item.deliverable[language]}</p>}
    {item.prerequisites.length > 0 && <details className="learning-library-prerequisites">
      <summary>{tx('先修内容','Prerequisites')}</summary>
      <ul>{item.prerequisites.map((id, index) => <li key={id}>
        {link(learningLibraryRoute({resource:id}), item.prerequisiteTitles[index][language])}
      </li>)}</ul>
    </details>}
    <div className="learning-library-actions">
      {item.href.startsWith('/') ? link(item.href, <>{openText}<span className="sr-only"> · {title}</span></>, 'button') :
        <a className="button" href={item.href} target="_blank" rel="noreferrer">{openText}<ProductIcon name="external" size={16}/><span className="sr-only"> · {title} · {tx('在新标签打开','opens in a new tab')}</span></a>}
    </div>
  </article>;
}
